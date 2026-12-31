import type { loadPyodide as loadRuntime } from "pyodide";

import { eventSchema } from "../../src/features/sandbox/protocol";
import { channel, listen } from "./channel";
import harness from "./trace.py";

declare const loadPyodide: typeof loadRuntime;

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
  try {
    const lock = assets["pyodide-lock.json"];
    if (!(lock instanceof ArrayBuffer)) throw Error("Missing runtime asset");
    py = await loadPyodide({
      indexURL: base,
      lockFileContents: new TextDecoder().decode(lock),
      jsglobals: Object.create(null),
    });
  } finally {
    // Drop the bootstrap's references even if the loader kept the fetch
    // callback. It now rejects every request, including the pinned files.
    for (const key of Object.keys(assets)) delete assets[key];
  }
  if (interrupt) py.setInterruptBuffer(interrupt);
  return (request) => {
    const output = channel(request);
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
      output.done(result.value, result.argumentsAfter, result.stdout);
    } catch (error) {
      output.fail(error);
    }
  };
});
