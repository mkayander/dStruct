import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

// Bundle just the worker adapter as in assets.mjs. Use Node's web streams in
// a disposable process and a synthetic loader to inspect the bootstrap bytes.
test("Python initialization releases pinned inputs on success and failure", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import assert from "node:assert/strict";
    import {build} from "esbuild";
    const {outputFiles} = await build({
      entryPoints: ["scripts/runner/python.ts"], bundle: true, write: false,
      format: "esm", loader: {".py":"text"},
    });
    const origin = "http://127.0.0.1:4174";
    globalThis.location = {origin};
    globalThis.crossOriginIsolated = true;
    for (const mode of ["success","failed","bypassed","ignored"]) {
      const fail=mode!=="success";
      const interrupt = new Uint8Array(new SharedArrayBuffer(1));
      const inputs = {
        "pyodide-lock.json": new TextEncoder().encode("{}").buffer,
        "pyodide.asm.wasm": new Uint8Array([5,6]).buffer,
        "python_stdlib.zip": new Uint8Array([7,8]).buffer,
        interrupt,
      };
      let reply, signal, checked = false;
      globalThis.postMessage = (message) => { reply = message };
      const factory = globalThis._createPyodideModule = async (options) => {
        const memory = options.wasmMemory;
        assert.equal(memory.buffer.byteLength, 20 * 1024 * 1024);
        assert.throws(() => memory.grow(2048-320+1),RangeError);
        options.HEAPU8 = new Uint8Array(mode==="ignored"? new ArrayBuffer(16):memory.buffer);
      };
      globalThis.loadPyodide = async ({indexURL, lockFileContents}) => {
        assert.equal(lockFileContents, "{}");
        assert.equal(indexURL, origin + "/0.29.4/");
        for (const name of ["pyodide.asm.wasm", "python_stdlib.zip"]) {
          const original = inputs[name];
          const response = await fetch(indexURL + name);
          if (name === "python_stdlib.zip") {
            assert.equal(await response.arrayBuffer(), original);
            assert.equal(response.bodyUsed, true);
            await assert.rejects(response.arrayBuffer(), TypeError);
            await assert.rejects(fetch(indexURL + name), /Missing runtime asset/);
            continue;
          }
          const {value} = await response.body.getReader().read();
          assert.equal(value.buffer, original);
          const fallback = await fetch(indexURL + name);
          assert.equal((await fallback.body.getReader().read()).value.buffer, original);
        }
        checked = true;
        if (mode!=="bypassed") await globalThis._createPyodideModule({});
        assert.equal(inputs["pyodide-lock.json"], undefined);
        if (mode!=="bypassed") assert.equal(inputs["pyodide.asm.wasm"], undefined);
        if (mode==="failed") throw Error("bootstrap failed");
        return { setInterruptBuffer(buffer) { signal = buffer } };
      };
      await import("data:text/javascript;base64," +
        Buffer.from(outputFiles[0].contents).toString("base64") + "#" + mode);
      await globalThis.onmessage({data:inputs});
      assert(checked);
      assert.equal(factory,globalThis._createPyodideModule);
      assert.equal(reply.type, fail ? "unavailable" : "initialized");
      if (!fail) {
        assert.equal(signal, interrupt);
        assert.equal(reply.interruptible, true);
      }
      assert.deepEqual(inputs, {});
      await assert.rejects(fetch(origin + "/0.29.4/pyodide.asm.wasm"), /Missing runtime asset/);
    }
  `,
    ],
    { encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
});

const binary = ["python", "python3"].find(
  (command) => spawnSync(command, ["-V"]).status === 0,
);

function runTraceChecks(checks: string) {
  const result = spawnSync(
    binary!,
    [
      "-I",
      "-c",
      `
import ast, json, pathlib
tree = ast.parse(pathlib.Path("scripts/runner/trace.py").read_text(encoding="utf-8"))
tree.body.pop()
exec(compile(tree, "trace.py", "exec"))
${checks}
  `,
    ],
    { encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
}

test.skipIf(!binary)(
  "Python frees observed objects after capture ends and preserves the actual result",
  () => {
    runTraceChecks(`
for limit in [16, 257]:
    events = []
    def observe(item):
        events.append(json.loads(item))
        return len(events) < limit
    result = execute({
        "entry": "count",
        "stdin": "",
        "input": "[[1]]",
        "code": """
import weakref
class Token: pass
def count(values):
    token = Token()
    ref = weakref.ref(token)
    del token
    for index in range(500):
        values[0] += 1
    return values[0] if ref() is None else -1
"""
    }, observe)
    assert len(events) == limit
    assert any("Token" in step["value"] for step in events)
    assert json.loads(result)["value"] == "501"
    assert "501" in json.loads(result)["argumentsAfter"]
  `);
  },
);

test.skipIf(!binary)(
  "Python cuts repeated large buffers without losing aliases or the final result",
  () => {
    runTraceChecks(`
events = []
def observe(item):
    events.append(json.loads(item))
    return True
result = json.loads(execute({
    "entry": "replace",
    "stdin": "",
    "input": "[[1]]",
    "code": """
class Custom(list):
    def __sizeof__(self):
        raise AssertionError("guest size hook invoked")
def replace(original):
    alias = original
    custom = Custom()
    for i in range(8):
        buffer = [i] * 65536
    small = [42]
    original[0] = 2
    return buffer
"""
}, observe))
states = [json.loads(e["value"])["fields"] for e in events
          if e["scope"] == "replace" and e["kind"] == "line"]
buffers = [s["buffer"] for s in states if "buffer" in s]
assert buffers[0]["fields"]["0"] == 0
assert buffers[-1] == {"$cut": True}
last = states[-1]
assert last["alias"] == {"$ref": states[0]["original"]["$id"]}
assert last["small"]["fields"]["0"] == 42
assert json.loads(result["value"])["fields"]["0"] == 7
assert json.loads(result["argumentsAfter"])["fields"]["0"]["fields"]["0"] == 2
  `);
  },
);

test.skipIf(!binary)(
  "a discarded memoryview does not pin a guest buffer while recording",
  () => {
    runTraceChecks(`
events = []
def observe(item):
    events.append(json.loads(item))
    return True
job = {
    "entry": "grow",
    "stdin": "",
    "input": "[]",
    "code": """
def grow():
    data = bytearray(b'abc')
    view = memoryview(data)
    del view
    data.extend(b'd')
    return len(data)
"""
}
plain = execute(dict(job, trace=False), observe)
assert json.loads(plain)["value"] == "4"
assert execute(job, observe) == plain
assert any(json.loads(step["value"])["fields"].get("view") == {"$cut": True}
           for step in events if step["kind"] == "line" and step["scope"] == "grow")
`);
  },
);

test.skipIf(!binary)(
  "Pip reports actual guest reads and no serializer reads",
  () => {
    runTraceChecks(`
def check(mode, args, code, expected, limit=256):
    events = []
    def observe(item):
        events.append(json.loads(item))
        return len(events) < limit
    job = dict(entry="solve", stdin="", input=json.dumps(args), code=code, pip=mode)
    plain = execute(dict(job, trace=False), observe)
    assert not events
    assert execute(job, observe) == plain
    assert all(step["kind"] == "highlight" and step["scope"] == "pip" for step in events)
    assert [(step["line"], json.loads(step["value"])) for step in events] == expected, events

grid = [[[0,1],[2,3]]]
check("grid", grid, """def solve(grid):
    print("static")
    grid[0][0] = 4
    grid[0].append(99)
    scratch = grid[0][-1]
    return grid
""", [])
check("grid", grid, """def solve(grid):
    row = grid[1]
    result = row[-1]
    for value in grid[0]:
        result += value
    return result
""", [(3,[1,1]),(4,[0,0]),(4,[0,1])])
check("grid", grid, """def solve(grid):
    return sum(grid[0]) + sum(grid[1])
""", [(2,[0,0])], limit=1)
check("flood", [2,2,[[1,2],[2,1]]], """def solve(rows, cols, cells):
    last = cells[-1]
    for row, col in cells:
        pass
    cells.append([1,1])
    scratch = cells[-1]
    return last
""", [(2,[1,0]),(3,[0,1]),(3,[1,0])])
`);
  },
);

test.skipIf(!binary)(
  "hosted Python compiles only the reviewed algorithm subset",
  () => {
    runTraceChecks(String.raw`
_restricted = True
_observe = lambda item: True
def check(source, entry="solve", trace=True):
    global _job
    _job=json.dumps(dict(code=source, entry=entry, stdin="ab", input="[]", trace=trace))
    return json.loads(run_guest())
assert "error" in check("def solve(): return 42")
exec(pathlib.Path("scripts/runner/algorithms.py").read_text(encoding="utf-8"))
for source in [
    "import math", "from collections import namedtuple", "from math import sqrt as _job",
    "from math import sqrt as ValueError", "class Sample: pass",
]:
    assert "unsupported" in check(source, "")["error"], source
for source in [
    "def solve(arg: _job): pass", "@staticmethod\ndef solve(): pass",
    "def solve(): return 5\nsolve = len", "def solve(): return 1\nsolve = lambda: 5",
    "def solve(): return 1\nsolve = str", "def solve(): return open('file')",
    "def solve(): return globals()", "def solve(): return _job",
    "def solve(): return 'text'.format()", "def solve(): return 'text'.upper",
    "def solve(): return " + "1+"*100 + "1",
]:
    assert "error" in check(source), source
assert "error" in check("def solve(): return 1", "Solution.solve")
assert "error" in check("def solve(): return 1", "len")
for source in [
    "class Solution(object):\n    def solve(self): return 1",
    "class Solution:\n    def solve(self): return self",
    "class Solution:\n    def solve(self): return 1\n    flag = 2",
    "class Solution:\n    @staticmethod\n    def solve(self): return 1",
    "class Solution:\n    def solve(self): return Solution",
    "class Solution:\n    def solve(self): return 1\n    def other(self): return 2",
    "from typing import get_type_hints\nclass Solution:\n    def solve(self): return 1",
]:
    assert "error" in check(source, "Solution.solve"), source
for tracing in [True, False]:
    assert check("from typing import List\nclass Solution:\n    def solve(self, nums: List[int] = [3,1]) -> int:\n        return max(nums)", "Solution.solve", tracing)["value"] == "3"
for trace in [True, False]:
    assert check("from bisect import bisect_left as locate\ndef solve(data: list[int] = [1,3]) -> int:\n    index: int = locate(data,2)\n    return index", trace=trace)["value"] == "1"
    assert check("from collections import Counter, defaultdict\ndef solve():\n    groups = defaultdict(list)\n    groups[0].append(Counter('abaab').most_common(1)[0][1])\n    return groups[0][0]", trace=trace)["value"] == "3"
    assert check("def solve() -> Missing[int]: return max(3, 5) + min([], default=4) + all([1]) + any([])", trace=trace)["value"] == "10"
    assert check("def solve(): return sum(range(4), start=8)", trace=trace)["value"] == "14"
    assert check("from math import sqrt\ndef solve(): return int(sqrt(49))", trace=trace)["value"] == "7"
    assert check("def solve():\n    def tri(n): return n+tri(n-1) if n else 0\n    return tri(6)", trace=trace)["value"] == "21"
    assert check("def solve(): return [num for num in range(3)].count(1)", trace=trace)["value"] == "1"
assert check("print(input().upper())", "", False)["stdout"]=="AB\n"
del _restricted
assert "error" in check("def solve(): return 42")
`);
  },
);
