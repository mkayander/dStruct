import {
  type Job,
  requestSchema,
  responseSchema,
} from "../../src/features/sandbox/protocol";

declare const __WORKERS__: Record<Job["language"], string>;
declare const __RUNNER_PARENT__: string;
const parentOrigin = __RUNNER_PARENT__;
const language = location.hash.slice(1);
if (
  window.parent !== window &&
  (language === "javascript" || language === "python")
)
  void boot(language);

async function boot(language: Job["language"]) {
  const controller = new AbortController();
  const worker = new Worker(__WORKERS__[language]);
  let ready = false,
    ended = false,
    received = 0;
  let port: MessagePort | undefined;
  let id: string | undefined;
  let timer = setTimeout(() => finish("Runtime startup timed out."), 25000);
  function finish(error?: string) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    controller.abort();
    worker.terminate();
    window.removeEventListener("message", accept);
    if (error) {
      if (port)
        port.postMessage({ version: 2, id, type: "error", message: error });
      else
        window.parent.postMessage(
          { version: 2, type: "unavailable" },
          parentOrigin,
        );
    }
    port?.close();
  }
  function accept(event: MessageEvent) {
    if (
      ended ||
      !ready ||
      port ||
      event.source !== window.parent ||
      event.origin !== parentOrigin ||
      event.ports.length !== 1
    )
      return;
    const parsed = requestSchema.safeParse(event.data);
    if (!parsed.success || parsed.data.language !== language) return;
    id = parsed.data.id;
    port = event.ports[0]!;
    port.onmessage = (event) => {
      if (event.data?.type === "cancel") finish("Cancelled");
    };
    clearTimeout(timer);
    timer = setTimeout(
      () => finish("Execution timed out after 5 seconds."),
      5000,
    );
    worker.postMessage(parsed.data);
  }
  window.addEventListener("pagehide", () => finish(), { once: true });
  worker.onerror = (event) => {
    event.preventDefault();
    finish("The execution worker could not finish.");
  };
  worker.onmessageerror = () => finish("Invalid worker response.");
  worker.onmessage = (reply) => {
    if (ended) return;
    if (!ready && reply.data?.type === "initialized") {
      ready = true;
      clearTimeout(timer);
      timer = setTimeout(() => finish("Unused runtime expired."), 90000);
      window.addEventListener("message", accept);
      window.parent.postMessage(
        { version: 2, type: "ready", language },
        parentOrigin,
      );
      return;
    }
    const parsed = responseSchema.safeParse(reply.data);
    if (!port || !parsed.success || parsed.data.id !== id) {
      finish("Unsupported worker response.");
      return;
    }
    const data = parsed.data;
    if (data.type === "batch") {
      if (data.start !== received || received + data.events.length > 256) {
        finish("Trace limit exceeded.");
        return;
      }
      received += data.events.length;
    }
    port.postMessage(data);
    if (data.type !== "batch") finish();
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
              redirect: "error",
              signal: controller.signal,
            });
            if (!response.ok) throw Error("Missing runtime");
            assets[file] = await response.arrayBuffer();
          },
        ),
      );
    }
    if (!ended) worker.postMessage(assets, Object.values(assets));
  } catch {
    finish("Runtime unavailable. Check the isolated host.");
  }
}
