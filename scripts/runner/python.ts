import type { loadPyodide as loadRuntime } from "pyodide";

import { eventSchema, type Job } from "../../src/features/sandbox/protocol";
import algorithms from "./algorithms.py";
import { channel, listen } from "./channel";
import harness from "./trace.py";

declare const loadPyodide: typeof loadRuntime;

// Pinned Pyodide 0.29.4 imports Emscripten's linear memory. This bounds
// the interpreter and Python allocations, not JS objects or the whole worker.
type ModuleOptions = {
  wasmMemory?: WebAssembly.Memory;
  HEAPU8?: Uint8Array;
};
declare let _createPyodideModule: (options: ModuleOptions) => Promise<unknown>;

listen("python", async (assets) => {
  const { interrupt } = assets;
  // Pyodide consumes only buffers supplied by the trusted bootstrap.
  // Worker response headers independently prohibit network and child workers.
  const base = location.origin + "/0.29.4/";
  globalThis.fetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith(base)) throw Error("Unapproved resource");
    const key = url.slice(base.length);
    const content = assets[key];
    if (!(content instanceof ArrayBuffer)) throw Error("Missing runtime asset");
    // A Response built from an ArrayBuffer copies the entire payload.
    // Give the trusted loader a view of the transferred buffer instead.
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(content));
        controller.close();
      },
    });
    const response = new Response(stream, {
      headers: {
        "Content-Type": key.endsWith("wasm")
          ? "application/wasm"
          : "application/zip",
      },
    });
    // Pyodide 0.29.4 installs the zip via arrayBuffer(). Give that one
    // consumer the transferred archive directly. Consume the body as well
    // so a second read still fails. Keep native WASM streaming untouched.
    if (key === "python_stdlib.zip") {
      delete assets[key];
      response.arrayBuffer = async () => {
        if (response.bodyUsed || stream.locked)
          throw new TypeError("Standard library already consumed");
        await stream.cancel();
        return content;
      };
    }
    return response;
  };
  let py: Awaited<ReturnType<typeof loadRuntime>>;
  const createModule = _createPyodideModule;
  let attached = false;
  try {
    // Match the pinned build's initial 20 MiB and cap growth at 128 MiB.
    // Refuse to run if a loader bypasses the factory or ignores the import.
    _createPyodideModule = async (options) => {
      const memory = new WebAssembly.Memory({ initial: 320, maximum: 2048 });
      options.wasmMemory = memory;
      const runtime = await createModule(options);
      // Streaming may fall back to reading the same WASM bytes again.
      // Release them once the module exists, before Python setup completes.
      delete assets["pyodide.asm.wasm"];
      attached = options.HEAPU8?.buffer === memory.buffer;
      return runtime;
    };
    let lock = assets["pyodide-lock.json"];
    if (!(lock instanceof ArrayBuffer)) throw Error("Missing runtime asset");
    const lockFileContents = new TextDecoder().decode(lock);
    delete assets["pyodide-lock.json"];
    lock = undefined;
    py = await loadPyodide({
      indexURL: base,
      lockFileContents,
      jsglobals: Object.create(null),
    });
    if (!attached) throw Error("Python memory limit unavailable");
  } finally {
    _createPyodideModule = createModule;
    // Drop the bootstrap's references even if the loader kept the fetch
    // callback. It now rejects every request, including the pinned files.
    for (const key of Object.keys(assets)) delete assets[key];
  }
  // Only the explicit two-origin development lab accepts unrestricted Python.
  const restricted = location.origin !== "http://127.0.0.1:4174";
  if (restricted) {
    py.runPython(algorithms);
    if (py.runPython("callable(algorithm_program)") !== true)
      throw Error("Python algorithm profile unavailable");
  }
  if (interrupt) py.setInterruptBuffer(interrupt);
  const run = (request: Job) => {
    const output = channel(request);
    py.globals.set("_restricted", restricted);
    py.globals.set("_job", JSON.stringify(request));
    py.globals.set("_observe", (step: string) => {
      if (output.full || typeof step !== "string" || step.length > 14000) {
        output.cut();
        return false;
      }
      output.record(eventSchema.parse(JSON.parse(step)));
      return true;
    });
    try {
      const result = JSON.parse(String(py.runPython(harness)));
      if (result.error) output.fail(new Error(result.error));
      else output.done(result.value, result.argumentsAfter, result.stdout);
    } catch (error) {
      output.fail(restricted ? new Error("Python execution failed.") : error);
    }
  };
  return restricted
    ? Object.assign(run, { pythonProfile: "algorithms-v1" })
    : run;
});
