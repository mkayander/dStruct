import { parse } from "@babel/parser";
import type { Node, Statement } from "@babel/types";

type Locals = Map<string, string>;

function bind(locals: Locals, node: Node | null | undefined, frame: string) {
  if (!node) return;
  if (node.type === "Identifier")
    locals.set(node.name, frame + ".id+':" + node.start + "'");
  else if (node.type === "RestElement") bind(locals, node.argument, frame);
  else if (node.type === "AssignmentPattern") bind(locals, node.left, frame);
  else if (node.type === "ArrayPattern") {
    for (const element of node.elements) bind(locals, element, frame);
  } else if (node.type === "ObjectPattern") {
    for (const prop of node.properties)
      bind(locals, prop.type === "RestElement" ? prop : prop.value, frame);
  } else if (node.type === "VariableDeclaration") {
    for (const item of node.declarations) bind(locals, item.id, frame);
  }
}

// var has one binding for the whole invocation, including loop headers,
// redeclarations and references in helpers preceding its declaration.
function hoist(statements: Statement[], locals: Locals, frame: string) {
  function visit(node: Statement) {
    switch (node.type) {
      case "VariableDeclaration":
        if (node.kind === "var") bind(locals, node, frame);
        break;
      case "BlockStatement":
        node.body.forEach(visit);
        break;
      case "IfStatement":
        visit(node.consequent);
        if (node.alternate) visit(node.alternate);
        break;
      case "ForInStatement":
      case "ForOfStatement":
      case "ForStatement": {
        const init = node.type === "ForStatement" ? node.init : node.left;
        if (init?.type === "VariableDeclaration") visit(init);
        visit(node.body);
        break;
      }
      case "WhileStatement":
      case "DoWhileStatement":
      case "LabeledStatement":
        visit(node.body);
        break;
      case "SwitchStatement":
        for (const branch of node.cases) branch.consequent.forEach(visit);
        break;
      case "TryStatement":
        visit(node.block);
        if (node.handler) visit(node.handler.body);
        if (node.finalizer) visit(node.finalizer);
        break;
      // Do not descend into nested functions or classes.
    }
  }
  statements.forEach(visit);
}

function bindLexical(statements: Statement[], locals: Locals, frame: string) {
  for (const node of statements)
    if (node.type === "VariableDeclaration" && node.kind !== "var")
      bind(locals, node, frame);
}

function getters(locals: Locals, hook: string) {
  const values = Array.from(locals)
    .filter(([name]) => name.length <= 80)
    .slice(-16);
  // After the event or byte cap, leave the guest's remaining computation
  // intact without allocating a closure per binding on each loop step.
  if (!values.length) return "[]";
  return (
    hook +
    ".recording?[" +
    values
      .map(
        ([name, id]) =>
          "[" + JSON.stringify(name) + "," + id + ",()=>" + name + "]",
      )
      .join(",") +
    "]:[]"
  );
}

function span(node: Node) {
  const { start, end } = node.loc!;
  return JSON.stringify([
    start.line,
    start.column + 1,
    end.line,
    end.column + 1,
  ]);
}

// Original source slices preserve ASI, directives, lexical this, receiver and
// evaluation order. Only observe a statement after it completes successfully.
export function instrument(
  code: string,
  entry: string,
  hook: string,
  trace: boolean,
) {
  const { program } = parse(code, {
    sourceType: "script",
    allowReturnOutsideFunction: true,
    createParenthesizedExpressions: true,
  });
  const changes: { at: number; text: string }[] = [];
  let length = code.length;
  function insert(at: number, text: string) {
    length += text.length;
    if (length > 1024 * 1024)
      throw Error(
        "Source too complex to trace. Try running without recording.",
      );
    changes.push({ at, text });
  }

  const entries = new Set<string>();
  function register(name: string, generator?: boolean) {
    if (generator && entry === name)
      throw Error(
        "Generator entries are not iterated. Choose a function that consumes the generator and run without recording.",
      );
    entries.add(name);
  }
  for (const node of program.body) {
    if (node.type === "FunctionDeclaration" && node.id)
      register(node.id.name, node.generator);
    if (node.type === "VariableDeclaration")
      for (const item of node.declarations) {
        if (item.id.type !== "Identifier") continue;
        let init = item.init;
        while (init?.type === "ParenthesizedExpression") init = init.expression;
        if (
          init?.type === "ArrowFunctionExpression" ||
          init?.type === "FunctionExpression"
        )
          register(item.id.name, init.generator);
      }
    if (node.type === "ClassDeclaration" && node.id)
      for (const method of node.body.body)
        if (
          method.type === "ClassMethod" &&
          method.kind === "method" &&
          !method.computed &&
          !method.static &&
          method.key.type === "Identifier"
        )
          register(node.id.name + "." + method.key.name, method.generator);
  }
  if (entry && !entries.has(entry))
    throw Error(
      "Choose a top-level function or class method, or leave the entry blank for a script.",
    );
  const [owner, method] = entry.split(".");
  const invoke = method
    ? "(..." + hook + ")=>new " + owner + "()." + method + "(..." + hook + ")"
    : entry;
  const suffix = entry ? "\nreturn " + invoke + ";" : "";
  const script =
    !entry ||
    program.body.some(
      (node) =>
        node.type !== "FunctionDeclaration" && node.type !== "ClassDeclaration",
    );

  // A logical loop index remains watchable throughout the loop. A closure
  // can outlive that iteration, so use the captured cell for nested readers.
  const capturedIds = new Map<string, string>();
  function iteration(
    statement: Statement,
    frame: string,
    header?: Node | null,
  ) {
    const cells = new Map<string, string>();
    if (header?.type === "VariableDeclaration" && header.kind !== "var")
      bind(cells, header, frame);
    if (statement.type === "BlockStatement")
      for (const node of statement.body)
        if (node.type === "VariableDeclaration" && node.kind !== "var")
          bind(cells, node, frame);
    if (!cells.size) return "";
    const token = hook + "_cell" + statement.start;
    for (const id of cells.values()) capturedIds.set(id, id + "+':'+ " + token);
    return "const " + token + "=" + frame + ".iteration();";
  }

  function body(
    statement: Statement,
    locals: Locals,
    frame: string,
    prefix = "",
  ) {
    if (statement.type === "BlockStatement") {
      insert(statement.start! + 1, prefix);
      sequence(statement.body, new Map(locals), frame);
    } else if (statement.type !== "FunctionDeclaration") {
      insert(statement.start!, "{" + prefix);
      sequence([statement], new Map(locals), frame);
      insert(statement.end!, "}");
    }
  }

  function expression(node: Node, locals: Locals, frame: string) {
    insert(
      node.start!,
      "(" +
        frame +
        ".at(" +
        span(node) +
        "," +
        getters(locals, hook) +
        ")," +
        frame +
        ".test((",
    );
    walk(node, locals, frame);
    insert(node.end!, ")))");
  }

  function sequence(statements: Statement[], locals: Locals, frame: string) {
    // Closures can read a declaration that appears later in the block.
    // Probe readers catch uninitialized lexical bindings without evaluating
    // initializers or user expressions a second time.
    bindLexical(statements, locals, frame);
    for (const node of statements) {
      const mark =
        ";" + frame + ".at(" + span(node) + "," + getters(locals, hook) + ");";
      if (node.type === "ReturnStatement") {
        insert(node.start!, mark);
        const argument = node.argument;
        if (argument) {
          // No whitespace is required in return(value), return!flag or return{}.
          insert(argument.start!, " " + frame + ".returned((");
          walk(argument, locals, frame);
          insert(argument.end!, "))");
        } else insert(node.start! + 6, " " + frame + ".returned(void 0)");
      } else if (
        node.type === "ExpressionStatement" ||
        node.type === "VariableDeclaration"
      ) {
        insert(node.start!, mark);
        walk(node, locals, frame);
        insert(node.end!, ";" + frame + ".after();");
      } else {
        if (node.type === "ThrowStatement") insert(node.start!, mark);
        walk(node, locals, frame);
      }
    }
  }

  function wrap(
    node: Node,
    content: Node,
    title: string,
    locals: Locals,
    frame: string,
  ) {
    const block =
      content.type === "BlockStatement" || content.type === "Program";
    const start = block
      ? (content.directives.at(-1)?.end ??
        content.start! + Number(content.type === "BlockStatement"))
      : content.start!;
    const end = content.end! - Number(content.type === "BlockStatement");
    insert(
      start,
      (block ? ";" : "{") +
        "const " +
        frame +
        "=" +
        hook +
        "(" +
        JSON.stringify(title) +
        "," +
        span(node) +
        ");" +
        frame +
        ".call(" +
        getters(locals, hook) +
        ");try{",
    );
    if (block) sequence(content.body, locals, frame);
    else {
      insert(
        start,
        frame +
          ".at(" +
          span(content) +
          "," +
          getters(locals, hook) +
          ");return " +
          frame +
          ".returned((",
      );
      walk(content, locals, frame);
      insert(end, "));");
    }
    const error = frame + "Error";
    insert(
      end,
      (node.type === "Program" ? suffix : "") +
        "\n}catch(" +
        error +
        "){" +
        frame +
        ".failed(" +
        error +
        ");throw " +
        error +
        "}finally{" +
        frame +
        ".leave()}" +
        (block ? "" : "}"),
    );
  }

  function walk(node: Node, locals: Locals, frame: string, label?: string) {
    switch (node.type) {
      case "FunctionDeclaration":
      case "FunctionExpression":
      case "ArrowFunctionExpression":
      case "ClassPrivateMethod":
      case "ClassMethod":
      case "ObjectMethod": {
        if (node.async || node.generator)
          throw Error(
            "Async functions and generators require running without recording.",
          );
        const token = hook + "_" + node.start;
        const inner = new Map(locals);
        for (const [name, id] of inner)
          inner.set(name, capturedIds.get(id) ?? id);
        // A body declaration can hide an outer binding from the beginning
        // of a function (including before that declaration is reached).
        if (node.body.type === "BlockStatement") {
          const shadowed = new Map<string, string>();
          for (const statement of node.body.body) {
            if (statement.type === "VariableDeclaration")
              bind(shadowed, statement, token);
            if (
              statement.type === "FunctionDeclaration" ||
              statement.type === "ClassDeclaration"
            )
              bind(shadowed, statement.id, token);
          }
          for (const name of shadowed.keys()) inner.delete(name);
          hoist(node.body.body, inner, token);
        }
        let title = label ?? "function";
        if ("key" in node) {
          if (node.key.type === "Identifier") title = node.key.name;
        } else if (node.type !== "ArrowFunctionExpression" && node.id)
          title = node.id.name;
        // An ordinary function inside a method receives its own receiver,
        // even when invoked with the same object. Only arrows inherit this.
        if (
          "key" in node ||
          (node.type !== "ArrowFunctionExpression" && inner.has("this"))
        )
          inner.set("this", token + ".id+':this'");
        for (const param of node.params) bind(inner, param, token);
        wrap(node, node.body, title, inner, token);
        return;
      }
      case "VariableDeclarator":
        if (node.init)
          walk(
            node.init,
            locals,
            frame,
            node.id.type === "Identifier" ? node.id.name : undefined,
          );
        return;
      case "BlockStatement":
        sequence(node.body, new Map(locals), frame);
        return;
      case "TryStatement": {
        walk(node.block, locals, frame);
        if (node.handler) walk(node.handler, locals, frame);
        if (node.finalizer) {
          // A normal finally does not replace a pending throw. Restore its
          // source only if cleanup reaches the end without a new exit.
          const restore = hook + "_restore" + node.start;
          body(
            node.finalizer,
            locals,
            frame,
            "const " + restore + "=" + frame + ".cleanup();",
          );
          insert(node.finalizer.end! - 1, ";" + restore + "();");
        }
        return;
      }
      case "CatchClause": {
        const inner = new Map(locals);
        bind(inner, node.param, frame);
        body(
          node.body,
          inner,
          frame,
          frame +
            ".caught(" +
            (node.param?.type === "Identifier" ? node.param.name : "") +
            ");",
        );
        return;
      }
      case "IfStatement":
        expression(node.test, locals, frame);
        body(node.consequent, locals, frame);
        if (node.alternate) body(node.alternate, locals, frame);
        return;
      case "WhileStatement":
      case "DoWhileStatement":
        expression(node.test, locals, frame);
        body(node.body, locals, frame, iteration(node.body, frame));
        return;
      case "ForInStatement":
      case "ForOfStatement":
      case "ForStatement": {
        const inner = new Map(locals);
        const init = node.type === "ForStatement" ? node.init : node.left;
        if (init?.type === "VariableDeclaration" && init.kind !== "var")
          bind(inner, init, frame);
        if (node.type === "ForStatement") {
          if (node.init?.type === "VariableDeclaration") {
            walk(node.init, inner, frame);
            // The initializer completes before the first condition, even
            // when the condition is false or the loop has no test.
            insert(
              node.init.end!,
              ", " +
                hook +
                "_init" +
                node.start +
                "=(" +
                frame +
                ".at(" +
                span(node.init) +
                "," +
                getters(inner, hook) +
                ")," +
                frame +
                ".after())",
            );
          } else if (node.init) expression(node.init, inner, frame);
          if (node.test) expression(node.test, inner, frame);
          if (node.update) expression(node.update, inner, frame);
          body(node.body, inner, frame, iteration(node.body, frame, init));
        } else {
          walk(node.right, locals, frame);
          body(
            node.body,
            inner,
            frame,
            iteration(node.body, frame, init) +
              frame +
              ".at(" +
              span(node.left) +
              "," +
              getters(inner, hook) +
              ");" +
              frame +
              ".after();",
          );
        }
        return;
      }
      case "LabeledStatement":
        // Preserve the label directly on its loop for continue <label>.
        if (
          node.body.type === "ReturnStatement" ||
          node.body.type === "ExpressionStatement" ||
          node.body.type === "ThrowStatement"
        )
          body(node.body, locals, frame);
        else walk(node.body, locals, frame);
        return;
      case "SwitchStatement": {
        expression(node.discriminant, locals, frame);
        // All cases share a lexical environment, even across fallthrough.
        const inner = new Map(locals);
        for (const branch of node.cases)
          bindLexical(branch.consequent, inner, frame);
        for (const branch of node.cases) {
          if (branch.test) expression(branch.test, inner, frame);
          sequence(branch.consequent, inner, frame);
        }
        return;
      }
      case "NewExpression":
        if (node.callee.type === "Identifier" && node.callee.name === "Proxy")
          throw Error("Proxies require running without recording.");
        break;
      case "WithStatement":
        throw Error("Dynamic scope requires running without recording.");
    }
    for (const child of Object.values(node)) {
      for (const part of Array.isArray(child) ? child : [child]) {
        if (
          part &&
          typeof part === "object" &&
          typeof part.type === "string" &&
          typeof part.start === "number"
        )
          walk(part as Node, locals, frame);
      }
    }
  }
  if (trace) {
    const frame = hook + "_script";
    const globals: Locals = new Map();
    if (script) {
      hoist(program.body, globals, frame);
      wrap(program, program, "script", globals, frame);
    } else walk(program, globals, frame);
  }
  let cursor = 0;
  let source = "";
  for (const change of changes.sort((left, right) => left.at - right.at)) {
    source += code.slice(cursor, change.at) + change.text;
    cursor = change.at;
  }
  source += code.slice(cursor) + (trace && script ? "" : suffix);
  return {
    source,
  };
}
