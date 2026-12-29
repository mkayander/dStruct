import { parse } from "@babel/parser";
import type { Function as Callable } from "@babel/types";
import { parser } from "@lezer/python";

import type { Job } from "./protocol";

type Parameter = {
  name: string;
  optional: boolean;
  keywordOnly?: boolean;
  positionalOnly?: boolean;
  rest?: boolean;
};
export type Candidate = {
  name: string;
  line: number;
  params: string[];
  script?: boolean;
  parameters: Parameter[];
  language: Job["language"];
};
type Plan = {
  json: string;
  error?: "JSON" | "REQUIRED" | "NAMED" | "KEYWORDS";
  name?: string;
};

function javascript(code: string) {
  const { program } = parse(code, {
    sourceType: "script",
    allowReturnOutsideFunction: true,
  });
  const found: Candidate[] = [];
  function add(name: string, fn: Callable) {
    if (fn.generator) return;
    const parameters = fn.params.map((param, index) => {
      const rest = param.type === "RestElement";
      const optional = param.type === "AssignmentPattern";
      const node = rest ? param.argument : optional ? param.left : param;
      const named = node.type === "Identifier";
      return {
        name: named ? node.name : "arg" + (index + 1),
        optional: optional || rest,
        rest,
        positionalOnly: !named,
      };
    });
    found.push({
      language: "javascript",
      name,
      line: fn.loc?.start.line ?? 1,
      parameters,
      params: parameters.map((item) => item.name),
    });
  }
  for (const node of program.body) {
    if (node.type === "FunctionDeclaration" && node.id) add(node.id.name, node);
    if (node.type === "VariableDeclaration") {
      for (const binding of node.declarations) {
        if (
          binding.id.type === "Identifier" &&
          (binding.init?.type === "FunctionExpression" ||
            binding.init?.type === "ArrowFunctionExpression")
        )
          add(binding.id.name, binding.init);
      }
    }
    if (node.type === "ClassDeclaration" && node.id) {
      for (const method of node.body.body) {
        if (
          method.type === "ClassMethod" &&
          method.kind === "method" &&
          !method.computed &&
          !method.static &&
          method.key.type === "Identifier"
        )
          add(node.id.name + "." + method.key.name, method);
      }
    }
    if (node.type === "ReturnStatement") {
      // A returned callable takes precedence over helpers defined above it.
      if (
        node.argument?.type === "FunctionExpression" ||
        node.argument?.type === "ArrowFunctionExpression"
      ) {
        found.length = 0;
        add("", node.argument);
        return found;
      }
      return [];
    }
  }
  // Top-level execution and calling a function are distinct requests.
  // Never run a pasted driver twice by silently invoking its only helper.
  if (
    program.body.some(
      (node) =>
        node.type !== "FunctionDeclaration" &&
        node.type !== "ClassDeclaration" &&
        node.type !== "EmptyStatement" &&
        (node.type !== "VariableDeclaration" ||
          node.declarations.some(
            (binding) =>
              binding.init?.type === "CallExpression" ||
              binding.init?.type === "NewExpression",
          )),
    )
  ) {
    for (const choice of found) choice.script = true;
  }
  return found;
}

type Syntax = ReturnType<typeof parser.parse>["topNode"];
function python(code: string) {
  const tree = parser.parse(code);
  let broken = false;
  tree.iterate({
    enter(node) {
      if (node.type.isError) broken = true;
    },
  });
  if (broken) return [];
  const found: Candidate[] = [];
  const text = (node: Syntax) => code.slice(node.from, node.to);
  let script = false;
  let previousOffset = 0;
  let line = 1;
  function add(definition: Syntax, method = false) {
    const id = definition.getChild("VariableName");
    const list = definition.getChild("ParamList");
    if (
      !id ||
      !list ||
      definition.getChild("async") ||
      (method && text(id).startsWith("_"))
    )
      return;
    const parameters: Parameter[] = [];
    let keywordOnly = false;
    let receiver = method;
    // Visit direct siblings only. Commas in annotations, defaults and strings
    // are children of their expression, never parameter separators.
    let start = list.from + 1;
    let param: Parameter | undefined;
    let star = "";
    for (let child = list.firstChild; child; child = child.nextSibling) {
      if (child.name === "," || child.name === ")") {
        if (code.slice(start, child.from).trim() === "/")
          for (const item of parameters) item.positionalOnly = true;
        if (star) keywordOnly = true;
        star = "";
        param = undefined;
        start = child.to;
      } else if (child.name === "*" || child.name === "**") star = child.name;
      else if (child.name === "VariableName" && !param) {
        param = {
          name: text(child),
          optional: !!star,
          keywordOnly,
          rest: !!star,
        };
        if (!receiver) parameters.push(param);
        receiver = false;
      } else if (child.name === "AssignOp" && param) param.optional = true;
    }
    for (; previousOffset < definition.from; previousOffset++)
      if (code[previousOffset] === "\n") line++;
    found.push({
      language: "python",
      name: (method ? "Solution." : "") + text(id),
      line,
      params: parameters.map((item) => item.name),
      parameters,
    });
  }
  for (let node = tree.topNode.firstChild; node; node = node.nextSibling) {
    if (node.name === "FunctionDefinition") add(node);
    else if (
      !["ClassDefinition", "ImportStatement", "Comment"].includes(node.name) &&
      !(
        node.name === "ExpressionStatement" &&
        node.firstChild?.name === "String"
      )
    )
      script = true;
    if (node.name === "ClassDefinition") {
      const id = node.getChild("VariableName");
      if (id && text(id) === "Solution") {
        for (const method of node
          .getChild("Body")
          ?.getChildren("FunctionDefinition") ?? [])
          add(method, true);
      }
    }
  }
  if (script) for (const choice of found) choice.script = true;
  return found;
}

// A draft is untrusted and frequently incomplete. Never evaluate defaults,
// construct a class or start an interpreter while the user is editing.
export function candidates(
  code: string,
  language: Job["language"],
): Candidate[] {
  if (code.length > 32768) return [];
  try {
    const found = language === "javascript" ? javascript(code) : python(code);
    return found.filter(
      (item) =>
        item.name.length <= 80 &&
        /^(?:[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)?)?$/.test(item.name),
    );
  } catch {
    return [];
  }
}

export function planInput(input: string, candidate?: Candidate): Plan {
  if (input.length > 8192) return { json: input, error: "JSON" };
  let args: unknown;
  try {
    args = JSON.parse(input);
  } catch {
    return { json: input, error: "JSON" };
  }
  if (Array.isArray(args)) {
    const missing = candidate?.parameters.find(
      (item, index) =>
        !item.optional && (item.keywordOnly || index >= args.length),
    );
    return missing
      ? {
          json: input,
          error: missing.keywordOnly ? "KEYWORDS" : "REQUIRED",
          name: missing.name,
        }
      : { json: input };
  }
  if (!candidate || !args || typeof args !== "object")
    return { json: input, error: "JSON" };
  const named = args as Record<string, unknown>;
  const fields = candidate.parameters;
  const unexpected = Object.keys(named).find(
    (key) =>
      !fields.some(
        (item) => item.name === key && !item.positionalOnly && !item.rest,
      ),
  );
  if (unexpected !== undefined)
    return { json: input, error: "NAMED", name: unexpected };
  const missing = fields.find(
    (item) => !item.optional && !Object.hasOwn(named, item.name),
  );
  if (missing) return { json: input, error: "REQUIRED", name: missing.name };
  if (candidate.language === "python") return { json: input };
  const positional: unknown[] = [];
  for (const field of fields) {
    if (!Object.hasOwn(named, field.name)) continue;
    if (fields[positional.length] !== field)
      return {
        json: input,
        error: "NAMED",
        name: fields[positional.length]?.name,
      };
    positional.push(named[field.name]);
  }
  return { json: JSON.stringify(positional) };
}
