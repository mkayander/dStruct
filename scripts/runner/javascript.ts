import { parse } from "@babel/parser";
import type { Node, Statement } from "@babel/types";

import { channel, type Start } from "./channel";

// Insert observations only at statement-list boundaries. No rewriting expressions,
// evaluating getters or wrapping original statements in a new lexical scope.
function instrument(code: string, entry: string, hook: string) {
  const ast = parse(code, {
    sourceType: "script",
    allowReturnOutsideFunction: true,
  });
  const changes: { at: number; text: string }[] = [];
  const names = new Set<string>();
  const top = ast.program.body;
  for (const node of top) {
    if (node.type === "FunctionDeclaration" && node.id) names.add(node.id.name);
    if (node.type === "VariableDeclaration")
      for (const item of node.declarations) {
        if (
          item.id.type === "Identifier" &&
          (item.init?.type === "ArrowFunctionExpression" ||
            item.init?.type === "FunctionExpression")
        )
          names.add(item.id.name);
      }
  }
  const returned = top.some((node) => node.type === "ReturnStatement");
  if (entry && !names.has(entry))
    throw Error(
      "Choose a top-level function or leave the entry blank for a script.",
    );
  function walk(node: Node, scope: string, params: string[]) {
    if (
      node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression"
    ) {
      const title =
        node.type === "ArrowFunctionExpression"
          ? "arrow"
          : (node.id?.name ?? "function");
      walk(
        node.body,
        title,
        node.params.flatMap((item) =>
          item.type === "Identifier" ? [item.name] : [],
        ),
      );
      return;
    }
    if (node.type === "Program" || node.type === "BlockStatement") {
      const locals = new Set(params);
      for (const statement of node.body as Statement[]) {
        if (statement.type === "FunctionDeclaration") {
          walk(statement, scope, []);
          continue;
        }
        const line = statement.loc?.start.line ?? 0;
        const bindings = Array.from(locals)
          .slice(0, 16)
          .map((name) => JSON.stringify(name) + ":()=>" + name)
          .join(",");
        changes.push({
          at: statement.start!,
          text:
            ";" +
            hook +
            "(" +
            line +
            "," +
            JSON.stringify(scope) +
            ",{" +
            bindings +
            "});",
        });
        walk(statement, scope, Array.from(locals));
        if (statement.type === "VariableDeclaration")
          for (const item of statement.declarations)
            if (item.id.type === "Identifier") locals.add(item.id.name);
      }
      return;
    }
    for (const child of Object.values(node)) {
      for (const part of Array.isArray(child) ? child : [child]) {
        if (
          part &&
          typeof part === "object" &&
          typeof part.type === "string" &&
          typeof part.start === "number"
        )
          walk(part as Node, scope, params);
      }
    }
  }
  walk(ast.program, "script", []);
  let result = code;
  for (const change of changes.sort((left, right) => right.at - left.at)) {
    result = result.slice(0, change.at) + change.text + result.slice(change.at);
  }
  return {
    source: result + (entry ? "\nreturn " + entry + ";" : ""),
    invoke: !!entry || returned,
  };
}

function encoder() {
  const ids = new WeakMap<object, number>();
  let nextId = 0;
  return function encode(value: unknown) {
    const seen = new Set<object>();
    let budget = 64;
    function visit(item: unknown, depth: number): unknown {
      if (--budget < 0 || depth > 5) return { $cut: true };
      if (typeof item === "string") return item.slice(0, 180);
      if (
        item === null ||
        typeof item === "boolean" ||
        (typeof item === "number" && Number.isFinite(item))
      )
        return item;
      if (typeof item !== "object")
        return {
          $type: typeof item,
          value:
            typeof item === "function"
              ? "function"
              : String(item).slice(0, 100),
        };
      if (!ids.has(item)) ids.set(item, ++nextId);
      const id = ids.get(item);
      if (seen.has(item)) return { $ref: id };
      seen.add(item);
      const fields: Record<string, unknown> = Object.create(null);
      if (item instanceof Map || item instanceof Set) {
        let index = 0;
        for (const entry of item) {
          if (index >= 16 || budget < 1) break;
          fields[index++] = visit(entry, depth + 1);
        }
        return {
          $id: id,
          kind: item instanceof Map ? "map" : "set",
          fields,
          more: item.size > index,
        };
      }
      let count = 0;
      for (const key in item) {
        if (!Object.hasOwn(item, key)) continue;
        if (++count > 16 || budget < 1) break;
        const desc = Object.getOwnPropertyDescriptor(item, key);
        fields[key.slice(0, 80)] =
          desc && "value" in desc
            ? visit(desc.value, depth + 1)
            : { $accessor: true };
      }
      return {
        $id: id,
        kind: Array.isArray(item) ? "array" : "object",
        fields,
        more:
          count > 16 ||
          budget < 1 ||
          (Array.isArray(item) && item.length !== count),
      };
    }
    const text = JSON.stringify(visit(value, 0));
    return text.length > 1999 ? '{"$cut":true}' : text;
  };
}

globalThis.onmessage = async ({ data: { request } }: MessageEvent<Start>) => {
  const output = channel(request);
  try {
    const args: unknown = JSON.parse(request.input);
    if (!Array.isArray(args)) throw Error("Arguments must be a JSON array.");
    const hook = "__observe" + request.id.replaceAll("-", "");
    const { source, invoke } = instrument(request.code, request.entry, hook);
    const encode = encoder();
    function observe(
      line: number,
      scope: string,
      bindings: Record<string, () => unknown>,
    ) {
      if (output.full) return;
      const values: Record<string, unknown> = Object.create(null);
      for (const [name, get] of Object.entries(bindings)) {
        try {
          values[name] = get();
        } catch {
          continue;
        }
      }
      output.record({ kind: "line", line, scope, value: encode(values) });
    }
    const lines = request.stdin.split("\n");
    const log = (...values: unknown[]) => {
      if (!output.full)
        output.record({
          kind: "output",
          line: 0,
          scope: "console",
          value: encode(values),
        });
    };
    const compile = new Function(hook, "console", "readLine", source);
    const fn = compile(
      observe,
      { log, warn: log, error: log },
      () => lines.shift() ?? "",
    );
    if (request.entry && typeof fn !== "function")
      throw Error("Expected an entry function.");
    const result =
      invoke && typeof fn === "function" ? await fn(...args) : await fn;
    const value = encode(result);
    output.record({
      kind: "return",
      line: 0,
      scope: request.entry || "script",
      value,
    });
    output.done(value);
  } catch (error) {
    output.fail(error);
  }
};
