import { expect, it } from "vitest";

import { candidates, planInput } from "../entry";

it("finds direct entries without executing the draft or selecting a nested helper", () => {
  const source = [
    "function combine(values, target) { function helper() {} }",
    "const test = (flag=false, ...rest) => flag;",
    "class Puzzle { constructor() {throw 1} go(input) {} static skip() {} }",
    'throw new Error("never run this")',
  ].join("\n");
  const choices = candidates(source, "javascript");
  expect(choices.map(({ name, line, params }) => [name, line, params])).toEqual(
    [
      ["combine", 1, ["values", "target"]],
      ["test", 2, ["flag", "rest"]],
      ["Puzzle.go", 3, ["input"]],
    ],
  );
  expect(planInput('{"target":0,"values":[2,7,[null]]}', choices[0])).toEqual({
    json: "[[2,7,[null]],0]",
  });
  expect(planInput("[]", choices[1])).toEqual({ json: "[]" });
  expect(planInput("[0]", choices[0])).toMatchObject({
    error: "REQUIRED",
    name: "target",
  });
});
it("recognizes reviewed returned functions and preserves false, empty and null", () => {
  const [entry] = candidates(
    "function helper(){}\nreturn function solve(first, second, last=null) {}",
    "javascript",
  );
  expect(entry).toMatchObject({
    name: "",
    line: 2,
    params: ["first", "second", "last"],
  });
  expect(planInput('{"first":false,"second":"","last":null}', entry).json).toBe(
    '[false,"",null]',
  );
  expect(planInput('{"first":false,"second":""}', entry).json).toBe(
    '[false,""]',
  );
  expect(planInput('{"__proto__":0}', entry)).toMatchObject({
    error: "NAMED",
    name: "__proto__",
  });
  expect(
    planInput(
      '{"last":0}',
      candidates("const test=(head=1,last=2)=>0", "javascript")[0],
    ),
  ).toMatchObject({ error: "NAMED", name: "head" });
});
it("parses multiline Python, nested defaults, keyword-only args and only direct Solution methods", () => {
  const source = [
    '"""def fake(arg): pass"""',
    "class Solution:",
    "    def _hidden(self): pass",
    "    def pair(self, values: dict[str, int],",
    '             target=(1,2), *, strict: bool, tag="a,b"):',
    "        def inner(): pass",
    "        return values",
    "def helper(self, count=2): pass",
  ].join("\n");
  const choices = candidates(source, "python");
  expect(choices.map(({ name, line, params }) => [name, line, params])).toEqual(
    [
      ["Solution.pair", 4, ["values", "target", "strict", "tag"]],
      ["helper", 8, ["self", "count"]],
    ],
  );
  expect(planInput("[{}]", choices[0])).toMatchObject({
    error: "KEYWORDS",
    name: "strict",
  });
  const input = '{"values":{"z":0},"strict":false}';
  expect(planInput(input, choices[0])).toEqual({ json: input });
  expect(planInput("[0]", choices[1])).toEqual({ json: "[0]" });
  expect(
    planInput(
      '{"values":0}',
      candidates("def read(values, /): pass", "python")[0],
    ),
  ).toMatchObject({ error: "NAMED" });
});
it("keeps scripts, ambiguous input and incomplete drafts out of automatic invocation", () => {
  for (const draft of [
    "def incomplete(",
    "print(input())",
    "# def fake():",
    "async def delayed(): pass",
  ])
    expect(candidates(draft, "python")).toEqual([]);
  for (const draft of [
    "const broken = ",
    "console.log(readLine())",
    " ".repeat(32768) + "function tooLong(){}",
  ])
    expect(candidates(draft, "javascript")).toEqual([]);
  for (const raw of ["null", "{}", "[", "false", " ".repeat(8192) + "[]"])
    expect(planInput(raw).error).toBe("JSON");
  expect(planInput("[]")).toEqual({ json: "[]" });
});

it("requires a choice when a driver may already call the only helper", () => {
  for (const source of [
    "function once(){}; once()",
    "function once(){}; const value=once()",
  ])
    expect(candidates(source, "javascript")[0]?.script).toBe(true);
  expect(
    candidates(
      "def once(): pass\nif __name__ == '__main__': once()",
      "python",
    )[0]?.script,
  ).toBe(true);
  expect(
    candidates(
      "from math import sqrt\ndef root(value): return sqrt(value)",
      "python",
    )[0]?.script,
  ).toBeFalsy();
  expect(
    candidates("const twice = value=>value*2", "javascript")[0]?.script,
  ).toBeFalsy();
});
