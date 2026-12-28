import {
  requestSchema,
  responseSchema,
} from "../../src/features/sandbox/protocol";

declare const __RUNNER_PARENT__: string;
const allowedHost = __RUNNER_PARENT__;
let active = false;
window.addEventListener("message", async (event) => {
  if (
    active ||
    event.source !== window.parent ||
    event.origin !== allowedHost ||
    event.ports.length !== 1
  )
    return;
  const request = requestSchema.safeParse(event.data);
  if (!request.success) return;
  active = true;
  const port = event.ports[0]!;
  const { id, language } = request.data;
  let worker: Worker | undefined;
  let ended = false,
    received = 0;
  const timer = setTimeout(
    () => finish("Execution timed out."),
    language === "python" ? 22000 : 6000,
  );
  function finish(error?: string) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    worker?.terminate();
    if (error)
      port.postMessage({ version: 1, id, type: "error", message: error });
    port.close();
  }
  port.onmessage = (message) => {
    if (message.data?.type === "cancel") finish("Cancelled");
  };
  try {
    const assets: Record<string, ArrayBuffer> = {};
    if (language === "python") {
      await Promise.all(
        ["pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map(
          async (file) => {
            const response = await fetch("/0.29.4/" + file, {
              credentials: "omit",
              referrerPolicy: "no-referrer",
            });
            if (!response.ok) throw new Error("Missing runtime");
            assets[file] = await response.arrayBuffer();
          },
        ),
      );
    }
    if (ended) return;
    worker = new Worker("/" + language + ".js");
    worker.onerror = (event) => {
      event.preventDefault();
      finish("The execution worker could not finish.");
    };
    worker.onmessageerror = () => finish("Invalid worker response.");
    worker.onmessage = (reply) => {
      if (ended) return;
      const parsed = responseSchema.safeParse(reply.data);
      if (!parsed.success || parsed.data.id !== id) {
        finish("Unsupported worker response.");
        return;
      }
      if (parsed.data.type === "batch") {
        if (
          parsed.data.start !== received ||
          received + parsed.data.events.length > 256
        ) {
          finish("Trace limit exceeded.");
          return;
        }
        received += parsed.data.events.length;
      }
      port.postMessage(parsed.data);
      if (parsed.data.type !== "batch") finish();
    };
    worker.postMessage(
      { request: request.data, assets },
      Object.values(assets),
    );
  } catch {
    finish("Runtime unavailable. Check the isolated host.");
  }
});
window.parent.postMessage({ type: "ready", version: 1 }, allowedHost);
