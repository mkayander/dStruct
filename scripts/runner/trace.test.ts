import { spawnSync } from "node:child_process";
import { Worker } from "node:worker_threads";
import { beforeAll, expect, test } from "vitest";

import { traceBudget } from "#/features/sandbox/budget";
import {
  eventSchema,
  type Observation,
  PROTOCOL_VERSION,
  type Reply,
  responseSchema,
} from "#/features/sandbox/protocol";
import { replay } from "#/features/sandbox/replay";
import { inspected, timeline } from "#/features/sandbox/timeline";
import { container, display, unpack } from "#/features/sandbox/watch";

type Result = {
  value: string;
  stdout?: string;
  argumentsAfter: string;
  limited: boolean;
  events: Observation[];
};
let workerSource: string;

// Exercise the real compiled QuickJS guest and worker, never evaluate a
// submission in the test process. Only the browser message transport is mocked.
beforeAll(() => {
  const built = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import {runnerAssets} from "./scripts/runner/assets.mjs";
    const {files} = await runnerAssets("http://localhost:3113");
    process.stdout.write(files.get("/javascript.js")[1]);
  `,
    ],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  if (built.status !== 0) throw Error(built.stderr);
  workerSource = `
    const {parentPort} = require("node:worker_threads");
    globalThis.postMessage = message => parentPort.postMessage(message);
    parentPort.on("message", data => globalThis.onmessage({data}));
    ${built.stdout}
  `;
});

async function javascript(
  code: string,
  entry: string,
  input: unknown,
  trace = true,
  interrupt?: Uint8Array<SharedArrayBuffer>,
  pip?: "grid" | "flood",
): Promise<Result> {
  const worker = new Worker(workerSource, { eval: true });
  const events: Observation[] = [];
  try {
    return await new Promise<Result>((resolve, reject) => {
      worker.on("error", reject);
      worker.on(
        "message",
        (
          message:
            Reply | { type: "initialized"; version: number; language: string },
        ) => {
          try {
            if (message.type === "initialized") {
              expect(message).toMatchObject({
                language: "javascript",
                version: PROTOCOL_VERSION,
              });
              worker.postMessage({
                id: crypto.randomUUID(),
                language: "javascript",
                version: PROTOCOL_VERSION,
                code,
                entry,
                input: JSON.stringify(input),
                stdin: "",
                trace,
                pip,
              });
              return;
            }
            const data = responseSchema.parse(message);
            if (data.type === "batch") {
              expect(data.start).toBe(events.length);
              expect(Buffer.byteLength(JSON.stringify(data))).toBeLessThan(
                32768,
              );
              events.push(...data.events);
            } else if (data.type === "error")
              reject(Object.assign(Error(data.message), { events }));
            else
              resolve({
                events,
                value: data.value,
                argumentsAfter: data.argumentsAfter,
                limited: data.limited,
                stdout: data.stdout,
              });
          } catch (error) {
            reject(error);
          }
        },
      );
      worker.postMessage(interrupt ? { interrupt } : {});
    });
  } finally {
    await worker.terminate();
  }
}

test("QuickJS honors a stop that races with dispatch even without tracing", async () => {
  const code =
    "function count(){let sum=0; for(let index=0;index<100000;index++)sum++; return sum}";
  const interrupt = new Uint8Array(new SharedArrayBuffer(1));
  expect((await javascript(code, "count", [], false, interrupt)).value).toBe(
    "100000",
  );
  Atomics.store(interrupt, 0, 2);
  await expect(javascript(code, "count", [], false, interrupt)).rejects.toThrow(
    /budget/,
  );
});

const binary = ["python", "python3"].find(
  (cmd) => spawnSync(cmd, ["-c", "pass"]).status === 0,
);
function python(
  code: string,
  entry: string,
  input: unknown,
  trace = true,
): Result {
  const result = spawnSync(
    binary!,
    [
      "-c",
      `
import ast, json, pathlib, sys
events=[]
def _observe(item):
    events.append(json.loads(item))
    return len(events)<256
_restricted=False
_job=sys.stdin.read()
tree=ast.parse(pathlib.Path("scripts/runner/trace.py").read_text(encoding="utf-8"))
last=tree.body.pop()
exec(compile(tree, "trace.py", "exec"))
result=json.loads(eval(compile(ast.Expression(last.value), "trace.py", "eval")))
print(json.dumps(dict(**result, events=events, limited=len(events)>=256)))
`,
    ],
    {
      encoding: "utf8",
      input: JSON.stringify({
        code,
        entry,
        input: JSON.stringify(input),
        trace,
        stdin: "",
      }),
    },
  );
  if (result.status !== 0) throw Error(result.stderr);
  const data = JSON.parse(result.stdout);
  return {
    ...data,
    events: data.events.map((event: unknown) => eventSchema.parse(event)),
  };
}

const pairs = `function reducePairs(text) {
  const pending = []
  for (const letter of text) {
    if (pending.at(-1) === letter) pending.pop()
    else pending.push(letter)
  }
  return pending.join("")
}`;
const matching = `def collapse(letters):
    kept = []
    for current in letters:
        if kept and kept[-1] == current:
            kept.pop()
        else:
            kept.append(current)
    return "".join(kept)`;

for (const language of ["javascript", "python"]) {
  const js = language === "javascript";
  const run = js ? javascript : python;
  const fixture = test.skipIf(!js && !binary);
  fixture(
    language +
      " replays a renamed frontier after a reordered and skipped neighbor",
    async () => {
      const source = js
        ? `function route(neighbors) {
  const pending = []
  for (const next of neighbors) {
    if (next === 'B') continue
    pending.push(next)
  }
  return pending.join("")
}`
        : `def route(neighbors):
    pending = []
    for next in neighbors:
        if next == "B": continue
        pending.append(next)
    return "".join(pending)`;
      const result = await run(source, "route", [["G", "B", "A"]]);
      expect(unpack(result.value)).toBe("GA");
      const steps = replay(result.events);
      const writes = steps.flatMap((step, index) =>
        step.changes
          .filter(
            (change) => change.kind === "mutate" && change.name === "pending",
          )
          .map((change) => ({
            line: step.event.line,
            values: container(change.after?.value)
              ? Object.values(change.after.value.fields)
              : [],
            index,
          })),
      );
      expect(writes.map(({ line, values }) => [line, values])).toEqual([
        [5, ["G"]],
        [5, ["G", "A"]],
      ]);
      const cursor = writes[0]!.index;
      expect(replay(result.events.slice(0, cursor + 1)).at(-1)).toEqual(
        steps[cursor],
      );
    },
  );
  fixture(
    language + " preserves the edited DFS stack and call site",
    async () => {
      const source = js
        ? `function visit(node) {
  if (node === "T") return node
  const next = node === "S" ? "B" : "T"
  return node + visit(next)
}`
        : `def visit(node):
    if node == "T": return node
    next = "B" if node == "S" else "T"
    return node + visit(next)`;
      const result = await run(source, "visit", ["S"]);
      expect(unpack(result.value)).toBe("SBT");
      const nested = replay(result.events).find(
        (step) =>
          step.frames.length === 3 &&
          step.frames
            .at(-1)
            ?.locals.some((item) => item.name === "node" && item.value === "T"),
      );
      expect(
        nested?.frames.map(
          (frame) => frame.locals.find((item) => item.name === "node")?.value,
        ),
      ).toEqual(["S", "B", "T"]);
      expect(nested?.frames.slice(0, 2).map((frame) => frame.line)).toEqual([
        4, 4,
      ]);
    },
  );
  fixture(
    language +
      " attributes all six edits to the completed line and rewinds each cursor",
    async () => {
      const source = js ? pairs : matching;
      const entry = js ? "reducePairs" : "collapse";
      const traced = await run(source, entry, ["abbaca"]);
      const off = await run(source, entry, ["abbaca"], false);
      expect(off.events).toEqual([]);
      expect({ ...traced, events: [] }).toEqual(off);
      expect(unpack(traced.value)).toBe("ca");
      const steps = replay(traced.events);
      const mutations = steps.flatMap((step) =>
        step.changes
          .filter((change) => change.kind === "mutate")
          .map((change) => [
            step.event.line,
            change.before?.text,
            change.after?.text,
          ]),
      );
      const push = js ? 5 : 7;
      const pop = js ? 4 : 5;
      expect(mutations).toEqual([
        [push, "[]", "[a]"],
        [push, "[a]", "[a, b]"],
        [pop, "[a, b]", "[a]"],
        [pop, "[a]", "[]"],
        [push, "[]", "[c]"],
        [push, "[c]", "[c, a]"],
      ]);
      for (let i = steps.length - 1; i >= 0; i--)
        expect(steps[i]).toEqual(replay(traced.events.slice(0, i + 1)).at(-1));
      const broken = await run(
        source.replace(js ? "===" : "==", js ? "!==" : "!="),
        entry,
        ["abbaca"],
      );
      expect(unpack(broken.value)).not.toBe("ca");
      const renamed = await run(
        source.replaceAll(js ? "pending" : "kept", "accumulator"),
        entry,
        ["zzX"],
      );
      expect(unpack(renamed.value)).toBe("X");
      expect(
        replay(renamed.events)
          .flatMap((step) => step.changes)
          .filter(
            (change) =>
              change.name === "accumulator" && change.kind === "mutate",
          ),
      ).toHaveLength(3);
    },
  );
  fixture(
    language +
      " keeps aliases, suspended caller state, throw attribution and recursion identities",
    async () => {
      const source = js
        ? `function work(items) {
      let same = items;
      let total = 3;
      function visit(level) {
        if (level) return visit(level-1);
        same.push(9);
        throw Error("failed");
      }
      try {total = visit(2)} catch {}
      total = total;
      return items;
    }`
        : `def work(items):
    same = items
    total = 3
    def visit(level):
        if level: return visit(level-1)
        same.append(9)
        raise ValueError("failed")
    try: total = visit(2)
    except ValueError: pass
    total = total
    return items`;
      const traced = await run(source, "work", [[1]]);
      const steps = replay(traced.events);
      const calls = steps.filter(
        (step) => step.event.scope === "visit" && step.event.kind === "call",
      );
      expect(new Set(calls.map((step) => step.event.frame)).size).toBe(3);
      const mutation = steps.find((step) =>
        step.changes.some((change) => change.kind === "mutate"),
      );
      expect(mutation?.event.line).toBe(6);
      expect(
        mutation?.frames[0]?.locals.find((item) => item.name === "items")?.text,
      ).toBe("[1, 9]");
      expect(
        steps.filter((step) => step.event.kind === "exception").length,
      ).toBeGreaterThan(0);
      expect(
        steps
          .flatMap((step) => step.changes)
          .filter(
            (change) => change.name === "total" && change.kind === "assign",
          ),
      ).toHaveLength(0);
      expect(display(unpack(traced.argumentsAfter))).toBe("[[1, 9]]");
    },
  );
}

test("QuickJS preserves lexical identity, postfix results, getters, and finally", async () => {
  const source = `function inspect(items) {
    "use strict";
    let count = 0, index = 0;
    const object = {get key(){count++;return 1}};
    const next = () => ++count;
    let result=items[index++]+=next();
    {let result=1;result++;}
    try { return object.key } finally { return [index,count,result] }
  }`;
  const trace = await javascript(source, "inspect", [[7]]);
  const off = await javascript(source, "inspect", [[7]], false);
  expect({ ...trace, events: [] }).toEqual(off);
  expect(display(unpack(trace.value))).toBe("[1, 2, 8]");
  const changes = replay(trace.events).flatMap((step) =>
    step.changes.filter((change) => change.name === "result"),
  );
  expect(new Set(changes.map((item) => item.id)).size).toBe(2);
  expect(display(unpack(trace.events.at(-1)!.value))).toBe("[1, 2, 8]");
});

test("QuickJS distinguishes separate same-line statements and defers the caller assignment", async () => {
  const source = `function solve(value) {
    function add(number){return number + 1}
    let lo = 0; lo = add(value); lo++;
    return lo
  }`;
  const steps = replay((await javascript(source, "solve", [3])).events);
  const writes = steps.filter((step) =>
    step.changes.some((change) => change.name === "lo"),
  );
  expect(writes.map((item) => item.event.column)).toEqual([5, 17, 34]);
  expect(writes[1]?.changes[0]?.after?.value).toBe(4);
  expect(steps.indexOf(writes[1]!)).toBeGreaterThan(
    steps.findIndex(
      (item) => item.event.scope === "add" && item.event.kind === "return",
    ),
  );
});

test("QuickJS class methods, destructuring, and bounded output survive instrumentation", async () => {
  const code = `class Example { run(values) {
    const [left,right] = values
    ;[values[0],values[1]] = [right,left]
    for(let i=0;i<1000;i++) values[0]++
    return values
  }}`;
  const trace = await javascript(code, "Example.run", [[4, 7]]);
  expect(trace.events).toHaveLength(256);
  expect(trace.limited).toBe(true);
  expect(display(unpack(trace.value))).toBe("[1007, 4]");
});

test.skipIf(!binary)(
  "Python captures grouped writes, deletion, aliasing and keyword-only arguments",
  () => {
    const code = `class Solution:
    def solve(self, *, number):
        rows = [[0] * 2] * 2
        rows[1][0] = number
        left = 1; right = 2
        left, right = right, left
        del right
        return rows`;
    const trace = python(code, "Solution.solve", { number: 9 });
    const steps = replay(trace.events);
    const rows = unpack(trace.value);
    expect(container(rows) && rows.fields["1"]).toEqual({ $ref: 2 });
    expect(
      steps
        .find((step) => step.event.line === 6)
        ?.changes.map((item) => item.name),
    ).toEqual(["left", "right"]);
    expect(steps.find((step) => step.event.line === 7)?.changes[0]?.kind).toBe(
      "delete",
    );
  },
);
for (const language of ["javascript", "python"]) {
  const js = language === "javascript";
  const run = js ? javascript : python;
  test.skipIf(!js && !binary)(
    language +
      " locates committed partial effects at the throw, never the catch",
    async () => {
      const source = js
        ? `function fail(items) {
      let target = 7
      try {
        target = (items.push(4), missing())
      } catch (error) {
        target += 2
      }
      return target
    }`
        : `def fail(items):
    target = 7
    try:
        items.append(4); target = missing()
    except NameError:
        target += 2
    return target`;
      const trace = await run(source, "fail", [[]]);
      const off = await run(source, "fail", [[]], false);
      expect({ ...trace, events: [] }).toEqual(off);
      expect(unpack(trace.value)).toBe(9);
      const steps = replay(trace.events);
      const mutation = steps.filter((step) =>
        step.changes.some((change) => change.kind === "mutate"),
      );
      expect(mutation).toHaveLength(1);
      expect(mutation[0]?.event).toMatchObject({ line: 4, phase: "throw" });
      expect(
        steps
          .flatMap((step) => step.changes)
          .filter(
            (change) => change.name === "target" && change.kind === "assign",
          ),
      ).toMatchObject([{ before: { value: 7 }, after: { value: 9 } }]);
    },
  );
}

test("QuickJS preserves class instance fields and one mutation through a child argument", async () => {
  const code = `class Box {
    constructor(items) { this.items=items }
    append() { this.items.push(4); return this.items }
  }
  function change(values) {
    const box=new Box(values)
    const result=box.append()
    return result===values && box.items===values
  }`;
  const trace = await javascript(code, "change", [[1]]);
  const off = await javascript(code, "change", [[1]], false);
  expect({ ...trace, events: [] }).toEqual(off);
  expect(unpack(trace.value)).toBe(true);
  const stack = replay(trace.events);
  expect(
    stack
      .filter((step) => step.changes.some((change) => change.kind === "mutate"))
      .map((step) => step.event.scope),
  ).toEqual(["constructor", "append"]);
  expect(
    stack.find(
      (step) => step.event.scope === "append" && step.event.kind === "line",
    )?.frames[0]?.locals[0]?.text,
  ).toBe("[1, 4]");
});

test("QuickJS preserves ASI, labelled continue, unary returns, and finally side effects", async () => {
  const code = `function run(values){
    const steps=[]
    function inspect(flag) {
      if (flag===0) return(2)
      if (flag===1) return{value:3}
      if (flag===2) return!flag
      if (flag===3) return-flag
      return
        100
    }
    outer: for (const value of values) {
      try {
        for(let index=0; index<2; index++){
          steps.push(inspect(value))
          continue outer
        }
      } finally {steps.push("ok")}
    }
    return steps
  }`;
  const trace = await javascript(code, "run", [[0, 1, 2, 3, 4]]);
  const off = await javascript(code, "run", [[0, 1, 2, 3, 4]], false);
  expect({ ...trace, events: [] }).toEqual(off);
  expect(display(unpack(trace.value))).toBe(
    "[2, ok, {value = 3}, ok, false, ok, -3, ok, undefined, ok]",
  );
});

test.each([
  "for (const value of items) { try { return value } finally { if (value < 0) continue } }",
  "try { return items.length } finally { for (const value of items) { try { return value } finally { break } } }",
])("QuickJS records only the surviving return in %s", async (body) => {
  const code = "function scan(items) {" + body + "}";
  const trace = await javascript(code, "scan", [[-1, -2]]);
  expect({ ...trace, events: [] }).toEqual(
    await javascript(code, "scan", [[-1, -2]], false),
  );
  expect(trace.events.at(-1)).toMatchObject({
    kind: "return",
    value: trace.value,
  });
});

test("Pip tracks only actual indexed grid reads with loop statement lines", async () => {
  const code = `function scan(grid) {
    const row = grid[1]
    if (row !== grid[1]) return -1
    row[1] = 4
    let total = 0
    for (let index = 0; index < row.length; index++) {
      total += row[index]
    }
    return total
  }`;
  const input = [
    [
      [1, 2],
      [3, 0],
    ],
  ];
  const result = await javascript(code, "scan", input, true, undefined, "grid");
  expect(result.events).toEqual(
    ["[1,0]", "[1,1]"].map((value) => ({
      kind: "highlight",
      scope: "pip",
      value,
      line: 7,
    })),
  );
  expect(result.value).toBe("7");
  expect({ ...result, events: [] }).toEqual(
    await javascript(code, "scan", input, false),
  );
});

test("Pip converts indexed flood pairs once without reading unrelated coordinates", async () => {
  const code =
    "function select(rows, cols, cells) {\n const [row, col] = cells[1];\n return row + col\n}";
  const result = await javascript(
    code,
    "select",
    [
      3,
      3,
      [
        [1, 2],
        [3, 1],
      ],
    ],
    true,
    undefined,
    "flood",
  );
  expect(result.events).toEqual([
    { kind: "highlight", scope: "pip", line: 2, value: "[2,0]" },
  ]);
  expect(result.value).toBe("4");
});

test("Pip truncates repeated reads without truncating the solution", async () => {
  const result = await javascript(
    "function scan(grid){let n=0; for(let i=0;i<300;i++) n+=grid[0][0];return n}",
    "scan",
    [[[1]]],
    true,
    undefined,
    "grid",
  );
  expect(result.events).toHaveLength(256);
  expect(result.limited).toBe(true);
  expect(result.value).toBe("300");
});

test("QuickJS invokes a script callback returned inside a conditional", async () => {
  const code =
    "if (true) {return values => values.reduce((sum, item) => sum + item, 0)}";
  for (const trace of [false, true]) {
    const reply = await javascript(code, "", [[2, 5]], trace);
    expect(reply.value).toBe("7");
  }
});

test("QuickJS gives a nested receiver its own binding while arrows capture this", async () => {
  const code = `class Counter {
    count() {
      this.value = 2
      const outer = () => this.value
      function add() { this.value += outer(); return this.value }
      return add.call({value: 4})
    }
  }`;
  const trace = await javascript(code, "Counter.count", []);
  expect(trace.value).toBe("6");
  const receiver = (scope: string) =>
    trace.events.find((event) => event.scope === scope && event.kind === "call")
      ?.bindings?.this;
  expect(receiver("count")).toBeDefined();
  expect(receiver("outer")).toBe(receiver("count"));
  expect(receiver("add")).toBeDefined();
  expect(receiver("add")).not.toBe(receiver("count"));
});

test("QuickJS isolates helper names from top-level script bindings", async () => {
  const code = `const console = [2, 5]
    const readLine = () => console.shift()
    function sum() { return readLine() + readLine() }`;
  for (const trace of [false, true]) {
    expect((await javascript(code, "sum", [], trace)).value).toBe("7");
    expect(
      (await javascript('"use strict"; return arguments.length', "", [], trace))
        .value,
    ).toBe("0");
  }
});

test("QuickJS invokes a class whose name is args", async () => {
  const code = "class args { count(items) { return items.length } }";
  const trace = await javascript(code, "args.count", [[3, 4]]);
  expect(trace.value).toBe("2");
  expect({ ...trace, events: [] }).toEqual(
    await javascript(code, "args.count", [[3, 4]], false),
  );
});

test.each([
  ["const run = (function* () { yield 5 })", "run"],
  ["class Example { *run() { yield 5 } }", "Example.run"],
])("QuickJS rejects unconsumed generators in %s", async (code, entry) => {
  await expect(javascript(code, entry, [], false)).rejects.toThrow(
    /Generator entries/,
  );
});

test("QuickJS reports unsupported recording before invoking asynchronous or generator entries", async () => {
  await expect(
    javascript("async function run(){return 5}", "run", []),
  ).rejects.toThrow(/without recording/);
  await expect(
    javascript("function* run(){yield 5}", "run", []),
  ).rejects.toThrow(/Generator entries/);
  await expect(
    javascript("async function run(){return 5}", "run", [], false),
  ).resolves.toMatchObject({ value: "5", events: [] });
});

test.skipIf(!binary)(
  "Python leaves postponed annotations and custom accessors untouched",
  () => {
    const code = `from __future__ import annotations
class Box:
    @property
    def __dict__(self):
        raise AssertionError("accessor was called")
    def __repr__(self):
        raise AssertionError("repr was called")
def run(values: MissingType) -> int:
    box = Box()
    return len(values)`;
    const trace = python(code, "run", [[0, 1]]);
    expect(trace.value).toBe("2");
    expect({ ...trace, events: [] }).toEqual(
      python(code, "run", [[0, 1]], false),
    );
    expect(() => python("async def run(): return 5", "run", [])).toThrow(
      /Async and generator/,
    );
    expect(() => python("def run(): yield 5", "run", [])).toThrow(
      /Async and generator/,
    );
  },
);

test("classic loop initialization, test and update keep their original locations", async () => {
  const code = `function run(){
    let total=0
    for(
      let index=0;
      index < 3;
      index++
    ) total+=index
    return total
  }`;
  const trace = await javascript(code, "run", []);
  const off = await javascript(code, "run", [], false);
  expect({ ...trace, events: [] }).toEqual(off);
  const steps = replay(trace.events);
  expect(
    steps.flatMap((step) =>
      step.changes
        .filter((change) => change.name === "index")
        .map((change) => [step.event.line, change.after?.value]),
    ),
  ).toEqual([
    [4, 0],
    [6, 1],
    [6, 2],
    [6, 3],
  ]);
});

test("a helper declared before its captured lexical binding owns the completed change", async () => {
  const code = `function run(){
    function bump(){ count++ }
    let count=0
    bump()
    return count
  }`;
  const trace = await javascript(code, "run", []);
  const changes = replay(trace.events).filter((step) =>
    step.changes.some((change) => change.name === "count"),
  );
  expect(changes.map((step) => step.event.scope)).toEqual(["run", "bump"]);
  expect(changes[1]?.frames[0]?.locals[0]?.value).toBe(1);
});

test("closures from separate loop iterations retain separate cells across repeated invocations", async () => {
  const code = `function run(){
    const read=[]
    for(let index=0;index<3;index++)read.push(()=>index)
    return [read[0](),read[1](),read[2](),read[0]()]
  }`;
  const trace = await javascript(code, "run", []);
  const off = await javascript(code, "run", [], false);
  expect({ ...trace, events: [] }).toEqual(off);
  expect(display(unpack(trace.value))).toBe("[0, 1, 2, 0]");
  const ids = trace.events
    .filter((event) => event.phase === "enter" && event.scope === "function")
    .map((event) => event.bindings?.index);
  expect(ids).toHaveLength(4);
  expect(new Set(ids).size).toBe(3);
  expect(ids[0]).toBe(ids[3]);
});

test("throw retains the original source through finally unless cleanup replaces the error", async () => {
  const code = `function run(replace){
    let total=0
    try {
      throw Error("original")
    } finally {
      total++
      if(replace)throw Error("replacement")
    }
  }`;
  for (const replace of [false, true]) {
    await expect(javascript(code, "run", [replace])).rejects.toMatchObject({
      message: replace ? "Error: replacement" : "Error: original",
      events: expect.arrayContaining([
        expect.objectContaining({
          kind: "exception",
          phase: "unwind",
          line: replace ? 7 : 4,
        }),
      ]),
    });
  }
});

test("QuickJS without recording prints bounded data without accessing guest properties", async () => {
  const script = `let reads=0;
    const record = {get trap(){reads++;return 5}};
    console.log("sum",3,[4,5],record);
    console.warn("warning");
    console.error("error");
    if (reads) throw Error("getter executed");`;
  const result = await javascript(script, "", [], false);
  expect(result.stdout).toBe(
    "sum 3 [4, 5] {trap = [Getter]}\nwarning\nerror\n",
  );
  expect(result.events).toEqual([]);
  expect(result.limited).toBe(false);
});

test.skipIf(!binary)(
  "unrecorded Python preserves print spacing, stderr order and the actual result",
  () => {
    const result = python(
      `import sys
def run():
    print("first", "second", sep=":", end=" ")
    print("last",file=sys.stderr)
    return 17`,
      "run",
      [],
      false,
    );
    expect(result.stdout).toBe("first:second last\n");
    expect(result.events).toEqual([]);
    expect(result.value).toBe("17");
  },
);

for (const language of ["javascript", "python"]) {
  const js = language === "javascript";
  const run = js ? javascript : python;
  test.skipIf(!js && !binary)(
    language +
      " bounds unrecorded output in UTF-16 units including the cutoff marker",
    async () => {
      const exact = js ? "console.log('a'.repeat(1999))" : "print('a'*1999)";
      const huge = js
        ? "console.log(String.fromCodePoint(0x1f600).repeat(100000)); console.log('ignored')"
        : "print(chr(0x1f600)*100000); print('ignored')";
      expect((await run(exact, "", [], false)).stdout).toBe(
        "a".repeat(1999) + "\n",
      );
      const result = await run(huge, "", [], false);
      expect(result.stdout).toBe("😀".repeat(999) + "…");
      expect(result.events).toEqual([]);
      expect(result.limited).toBe(false);
    },
  );

  test.skipIf(!js && !binary)(
    language +
      " never mixes trace events with fallback output after truncation",
    async () => {
      const code = js
        ? "for(let index=0;index<300;index++)console.log('trace')"
        : "for index in range(300): print('trace')";
      const trace = await run(code, "", []);
      expect(trace.events.some((event) => event.kind === "output")).toBe(true);
      expect(trace.stdout).toBeUndefined();
      expect(
        (await run(js ? "1+1" : "pass", "", [], false)).stdout,
      ).toBeUndefined();
    },
  );
}

test("QuickJS follows function-scoped var across blocks, loops and a redeclared parameter", async () => {
  const code = `function sum(items, total){
    function add(){ total += current }
    for(var index=0; index<items.length; index++){
      if(items[index]){ var current = items[index]; var total; add() }
    }
    current++;
    total += index;
    return total + current
  }`;
  const trace = await javascript(code, "sum", [[1, 2], 4]);
  expect({ ...trace, events: [] }).toEqual(
    await javascript(code, "sum", [[1, 2], 4], false),
  );
  expect(trace.value).toBe("12");
  const steps = replay(trace.events);
  for (const name of ["current", "index", "total"]) {
    const ids = steps.flatMap((step) =>
      step.changes
        .filter((change) => change.name === name)
        .map((change) => change.id),
    );
    expect(new Set(ids).size).toBe(1);
  }
  expect(
    steps
      .find((step) => step.event.line === 6)
      ?.changes.find((change) => change.name === "current")?.after?.value,
  ).toBe(3);
  const increments = steps.filter(
    (step) =>
      step.event.scope === "add" &&
      step.changes.some((change) => change.name === "total"),
  );
  expect(increments.map((step) => step.event.line)).toEqual([2, 2]);
});

test("QuickJS carries switch lexical bindings through fallthrough and restores the outer scope", async () => {
  const code = `function pick(key){
    let value=10;
    switch(key){
      case 1: let value=2;
      case 2: value++;
              key=value; break;
    }
    return key + value
  }`;
  const trace = await javascript(code, "pick", [1]);
  expect({ ...trace, events: [] }).toEqual(
    await javascript(code, "pick", [1], false),
  );
  expect(trace.value).toBe("13");
  const writes = replay(trace.events).flatMap((step) =>
    step.changes
      .filter((change) => change.name === "value")
      .map((change) => [step.event.line, change.after?.value]),
  );
  expect(writes).toEqual([
    [2, 10],
    [4, 2],
    [5, 3],
  ]);
});

test("QuickJS completes a large local loop after the observation cap", async () => {
  const code = `function summarize(items){
    const first=1,second=2,third=3,fourth=4,fifth=5,sixth=6,seventh=7,eighth=8,ninth=9,tenth=10;
    let score=0;
    for(let index=0; index<500000; index++){
      score += index % (first + second + third + fourth + fifth + sixth + seventh + eighth + ninth + tenth)
    }
    items.push(score)
    return score
  }`;
  const off = await javascript(code, "summarize", [[]], false);
  const trace = await javascript(code, "summarize", [[]]);
  expect(trace.events).toHaveLength(256);
  expect(trace.limited).toBe(true);
  expect(trace.value).toBe(off.value);
  expect(trace.argumentsAfter).toBe(off.argumentsAfter);
}, 15000);

for (const language of ["javascript", "python"]) {
  const js = language === "javascript";
  const run = js ? javascript : python;
  const fixture = test.skipIf(!js && !binary);

  fixture(
    language +
      " follows sibling calls, shadowed locals and a shared argument through mutual recursion",
    async () => {
      const source = js
        ? `function branch(depth, log) {
  let score = depth * 10;
  if (depth === 0) {
    log.push(score);
    return 1;
  }
  score = hop(depth - 1,log);
  score += hop(depth - 1,log);
  return score;
}
function hop(depth, log) {
  const score = depth + 1;
  return branch(depth, log) + score;
}`
        : `def branch(depth, log):
    score = depth * 10
    if depth == 0:
        log.append(score)
        return 1

    score = hop(depth - 1,log)
    score += hop(depth - 1,log)
    return score

def hop(depth, log):
    score = depth + 1
    return branch(depth, log) + score`;
      const recorded = await run(source, "branch", [2, []]);
      const baseline = await run(source, "branch", [2, []], false);
      expect(recorded.value).toBe("12");
      expect(display(unpack(recorded.argumentsAfter))).toBe(
        "[2, [0, 0, 0, 0]]",
      );
      expect(recorded.limited).toBe(false);
      expect({ ...recorded, events: [] }).toEqual(baseline);
      const trace = timeline(recorded.events);
      const leaves = trace.steps.flatMap((step, index) =>
        step.changes.some(
          (change) => change.kind === "mutate" && change.name === "log",
        )
          ? [index]
          : [],
      );
      expect(leaves).toHaveLength(4);
      const frames = new Set<number>();
      for (const [offset, index] of leaves.entries()) {
        const view = inspected(trace, { index, direction: "seek" });
        const chain = view.step!.frames;
        expect(chain.map((frame) => frame.scope)).toEqual([
          "branch",
          "hop",
          "branch",
          "hop",
          "branch",
        ]);
        expect(view.lines).toBe(4);
        const leaf = view.active!;
        frames.add(leaf.id);
        const binding = leaf.locals.find((local) => local.name === "score")!;
        const pin = { frame: leaf.id, id: binding.id, name: binding.name };
        expect(
          inspected(trace, { index, direction: "seek" }, pin).selected?.text,
        ).toBe("0");
        for (const other of leaves.filter((position) => position !== index))
          expect(
            inspected(trace, { index: other, direction: "seek" }, pin).selected,
          ).toBeUndefined();
        const scores = chain.map(
          (frame) => frame.locals.find((local) => local.name === "score")?.text,
        );
        expect(scores).toEqual([
          offset < 2 ? "20" : "6",
          "2",
          offset % 2 ? "2" : "10",
          "1",
          "0",
        ]);
        for (const frame of chain) {
          const caller = inspected(
            trace,
            { index, direction: "seek" },
            undefined,
            frame.id,
          );
          expect(
            caller.locals.find((local) => local.name === "log")?.text,
          ).toBe(
            "[" +
              Array(offset + 1)
                .fill(0)
                .join(", ") +
              "]",
          );
        }
        const target = trace.out[index]!;
        expect(trace.steps[target]?.frames.at(-1)?.id).toBe(chain.at(-2)?.id);
        expect(
          inspected(
            trace,
            { index: target - 1, direction: "back", from: target },
            pin,
          ).selected?.text,
        ).toBe("0");
        expect(
          timeline(recorded.events.slice(0, index + 1)).out[index],
        ).toBeUndefined();
      }
      expect(frames.size).toBe(4);
    },
  );
  // The local Python adapter supports Solution methods. The hosted
  // algorithms profile rejects classes before execution.
  fixture(
    language +
      " preserves callback receivers and the interrupted assignment across two unwinds",
    async () => {
      const source = js
        ? `class Solution {
  sample(items) {
    const Map = items;
    let result = 80;
    this.increment = 4;
    function write(value) {
      Map.push(value + this.increment);
      throw Error("skip");
    }
    function visit(receiver) {
      return write.call(receiver, 5);
    }
    try {
      result = visit(this);
    } catch (problem) {
      Map.push(result);
    }
    return result;
  }
}`
        : `class Solution:
    def sample(self, items):
        Map = items
        result = 80
        self.increment = 4
        def write(receiver, value):
            Map.append(value + receiver.increment)
            raise ValueError("skip")

        def visit(receiver):
            return write(receiver, 5)

        try:
            result = visit(self)
        except ValueError:
            Map.append(result)

        return result`;
      const recorded = await run(source, "Solution.sample", [[]]);
      const baseline = await run(source, "Solution.sample", [[]], false);
      expect(recorded.value).toBe("80");
      expect(display(unpack(recorded.argumentsAfter))).toBe("[[9, 80]]");
      expect({ ...recorded, events: [] }).toEqual(baseline);
      const trace = timeline(recorded.events);
      const interrupted = trace.steps.findIndex(
        (step) => step.event.kind === "exception" && step.event.line === 8,
      );
      expect(interrupted).toBeGreaterThan(0);
      const changes = trace.steps.flatMap((step) => step.changes);
      expect(
        changes
          .filter((change) => change.name === "result")
          .map((change) => change.kind),
      ).toEqual(["create"]);
      const mutations = trace.steps.flatMap((step) =>
        step.changes
          .filter(
            (change) =>
              change.kind === "mutate" &&
              ["Map", "items"].includes(change.name),
          )
          .map((change) => [step.event.line, change.after?.text]),
      );
      expect(mutations).toEqual([
        [7, "[9]"],
        [16, "[9, 80]"],
      ]);
      const firstExit = trace.out[interrupted]!;
      expect(trace.steps[firstExit]?.frames.at(-1)?.scope).toBe("visit");
      const secondExit = trace.out[firstExit]!;
      expect(trace.steps[secondExit]?.frames.at(-1)?.scope).toBe("sample");
      expect(
        inspected(trace, {
          index: secondExit - 1,
          from: secondExit,
          direction: "back",
        }).active?.scope,
      ).toBe("visit");
    },
  );
  fixture(
    language +
      " keeps a complete result after the last batch and resets the next job",
    async () => {
      const source = js
        ? `function pack(size) {
  let total = 0;
  for (let index=0; index<size; index++) {
    total += index;
  }
  return total;
}`
        : `def pack(size):
    total = 0
    for index in range(size):
        total += index
    return total`;
      const recorded = await run(source, "pack", [300]);
      const baseline = await run(source, "pack", [300], false);
      expect(recorded).toMatchObject({
        limited: true,
        value: "44850",
        argumentsAfter: baseline.argumentsAfter,
      });
      expect(recorded.value).toBe(baseline.value);
      expect(recorded.events).toHaveLength(256);
      const trace = timeline(recorded.events);
      const collected: Observation[] = [];
      const budget = traceBudget({
        language: js ? "javascript" : "python",
        code: source,
      });
      const id = crypto.randomUUID();
      for (let start = 0; start < recorded.events.length; start += 4) {
        const events = recorded.events.slice(start, start + 4);
        expect(
          budget({
            type: "batch",
            version: PROTOCOL_VERSION,
            id,
            start,
            events,
          }),
        ).toBe(true);
        collected.push(...events);
        const incremental = timeline(collected);
        for (const index of [start - 1, start, start + 3]) {
          if (index >= 0)
            expect(incremental.steps[index]).toEqual(trace.steps[index]);
        }
      }
      const retry = await run(source, "pack", [2]);
      expect(retry).toMatchObject({ limited: false, value: "1" });
      expect(retry.events[0]?.phase).toBe("enter");
      expect(retry.events.at(-1)?.phase).toBe("return");
    },
  );
  fixture(
    language +
      " steps out of adjacent calls in one expression without inventing a caller snapshot",
    async () => {
      const source = js
        ? `function leaf(value) {
  return value+1;
}
function twice(value) {
  return leaf(value) + leaf(value);
}`
        : `def leaf(value):
    return value+1

def twice(value):
    return leaf(value) + leaf(value)`;
      const recorded = await run(source, "twice", [6]);
      expect(recorded.value).toBe("14");
      const trace = timeline(recorded.events);
      const calls = trace.steps.flatMap((step, index) =>
        step.event.scope === "leaf" && step.event.phase === "enter"
          ? [index]
          : [],
      );
      expect(calls).toHaveLength(2);
      const caller = trace.steps[calls[0]!]!.frames.at(-2)!;
      for (const index of calls) {
        const target = trace.out[index]!;
        expect(trace.steps[target]?.frames.at(-1)?.id).toBe(caller.id);
        expect(trace.steps[target]?.event.line).toBe(5);
      }
      const last = calls[1]!;
      expect(trace.out[calls[0]!]).toBeGreaterThan(last);
      expect(
        timeline(recorded.events.slice(0, last + 1)).out[calls[0]!],
      ).toBeUndefined();
    },
  );
}
