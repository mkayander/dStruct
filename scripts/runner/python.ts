import type { loadPyodide as loadRuntime } from "pyodide";

import { eventSchema } from "../../src/features/sandbox/protocol";
import { channel, listen } from "./channel";
import harness from "./trace.py";

declare const loadPyodide: typeof loadRuntime;

listen("python", async ({ interrupt, ...assets }) => {
  // Pyodide consumes only buffers supplied by the trusted bootstrap.
  // Worker response headers independently prohibit network and child workers.
  const base = location.origin + "/0.29.4/";
  globalThis.fetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith(base)) throw Error("Unapproved resource");
    const key = url.slice(base.length);
    const content = assets[key];
    if (!(content instanceof ArrayBuffer)) throw Error("Missing runtime asset");
    return new Response(content, {
      headers: {
        "Content-Type": key.endsWith("wasm")
          ? "application/wasm"
          : "application/zip",
      },
    });
  };
  const lock = assets["pyodide-lock.json"];
  if (!(lock instanceof ArrayBuffer)) throw Error("Missing runtime asset");
  const py = await loadPyodide({
    indexURL: base,
    lockFileContents: new TextDecoder().decode(lock),
    jsglobals: Object.create(null),
  });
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
