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
    for (const fail of [false, true]) {
      const interrupt = new Uint8Array(new SharedArrayBuffer(1));
      const inputs = {
        "pyodide-lock.json": new TextEncoder().encode("{}").buffer,
        "pyodide.asm.wasm": new Uint8Array([5,6]).buffer,
        "python_stdlib.zip": new Uint8Array([7,8]).buffer,
        interrupt,
      };
      let reply, signal, checked = false;
      globalThis.postMessage = (message) => { reply = message };
      globalThis.loadPyodide = async ({indexURL, lockFileContents}) => {
        assert.equal(lockFileContents, "{}");
        assert.equal(indexURL, origin + "/0.29.4/");
        for (const name of ["pyodide.asm.wasm", "python_stdlib.zip"]) {
          const response = await fetch(indexURL + name);
          const {value} = await response.body.getReader().read();
          assert.equal(value.buffer, inputs[name]);
        }
        checked = true;
        if (fail) throw Error("bootstrap failed");
        return { setInterruptBuffer(buffer) { signal = buffer } };
      };
      await import("data:text/javascript;base64," +
        Buffer.from(outputFiles[0].contents).toString("base64") + "#" + fail);
      await globalThis.onmessage({data:inputs});
      assert(checked);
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
