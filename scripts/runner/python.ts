import type { loadPyodide as loadRuntime } from "pyodide";

import type { Observation } from "../../src/features/sandbox/protocol";
import { channel, type Start } from "./channel";
import harness from "./trace.py";

declare const loadPyodide: typeof loadRuntime;

globalThis.onmessage = async ({
  data: { request, assets },
}: MessageEvent<Start>) => {
  const output = channel(request);
  try {
    // Pyodide consumes only buffers supplied by the trusted bootstrap.
    // Worker response headers independently prohibit network and child workers.
    const base = location.origin + "/0.29.4/";
    globalThis.fetch = async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.startsWith(base)) throw Error("Unapproved resource");
      const key = url.slice(base.length);
      const content = assets[key];
      if (!(content instanceof ArrayBuffer))
        throw Error("Missing runtime asset");
      return new Response(content, {
        headers: {
          "Content-Type": key.endsWith("wasm")
            ? "application/wasm"
            : "application/zip",
        },
      });
    };
    const py = await loadPyodide({
      indexURL: base,
      lockFileContents: new TextDecoder().decode(assets["pyodide-lock.json"]),
      jsglobals: Object.create(null),
    });
    py.globals.set("_job", JSON.stringify(request));
    py.globals.set("_observe", (step: string) => {
      if (output.full) return false;
      output.record(JSON.parse(step) as Observation);
      return true;
    });
    const result = py.runPython(harness);
    output.done(String(result));
  } catch (error) {
    output.fail(error);
  }
};
