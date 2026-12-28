import { parse } from "@babel/parser";
import type { Node, Statement } from "@babel/types";

// Insert observations only at statement-list boundaries. No rewriting expressions,
// evaluating getters or wrapping original statements in a new lexical scope.
export function instrument(
  code: string,
  entry: string,
  hook: string,
  trace: boolean,
) {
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
          .map((name) => "[" + JSON.stringify(name) + "]:()=>" + name)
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
  if (trace) walk(ast.program, "script", []);
  let cursor = 0;
  let result = "";
  for (const change of changes.sort((left, right) => left.at - right.at)) {
    result += code.slice(cursor, change.at) + change.text;
    cursor = change.at;
    if (result.length > 1024 * 1024)
      throw Error(
        "Source too complex to trace. Try running without recording.",
      );
  }
  result += code.slice(cursor);
  return {
    source: result + (entry ? "\nreturn " + entry + ";" : ""),
    invoke: !!entry || returned,
  };
}
