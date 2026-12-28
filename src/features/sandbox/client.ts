import {
  type Job,
  type Observation,
  requestSchema,
  responseSchema,
} from "./protocol";

const origin = "http://127.0.0.1:4174";
export function execute(
  input: Job,
  signal: AbortSignal,
  onBatch: (events: Observation[]) => void,
) {
  return new Promise<{ value: string; limited: boolean }>((resolve, reject) => {
    if (window.location.origin !== "http://localhost:3113")
      throw Error("The isolated test host is unavailable here.");
    const job = requestSchema.parse(input);
    const channel = new MessageChannel();
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    frame.title = "Isolated execution";
    frame.referrerPolicy = "no-referrer";
    frame.hidden = true;
    frame.src = origin;
    let received = 0;
    let sent = false;
    const timer = setTimeout(
      () => fail("The isolated runner did not respond."),
      30000,
    );
    function cleanup() {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      window.removeEventListener("message", ready);
      channel.port1.close();
      if (!sent) channel.port2.close();
      frame.remove();
    }
    function fail(message: string) {
      cleanup();
      reject(new Error(message));
    }
    function cancel() {
      channel.port1.postMessage({ type: "cancel" });
      fail("Stopped");
    }
    function ready(event: MessageEvent) {
      if (
        event.source !== frame.contentWindow ||
        event.origin !== origin ||
        sent
      )
        return;
      if (event.data?.type !== "ready" || event.data.version !== 1) {
        fail("Incompatible runner.");
        return;
      }
      sent = true;
      frame.contentWindow?.postMessage(job, origin, [channel.port2]);
    }
    channel.port1.onmessage = (message) => {
      const response = responseSchema.safeParse(message.data);
      if (!response.success || response.data.id !== job.id) {
        fail("Invalid runner message.");
        return;
      }
      const data = response.data;
      if (data.type === "error") {
        fail(data.message);
        return;
      }
      if (data.type === "batch") {
        if (data.start !== received || received + data.events.length > 256) {
          fail("Invalid trace sequence.");
          return;
        }
        received += data.events.length;
        onBatch(data.events);
        return;
      }
      cleanup();
      resolve({ value: data.value, limited: data.limited });
    };
    if (signal.aborted) {
      cancel();
      return;
    }
    channel.port1.onmessageerror = () => fail("Unreadable runner message.");
    signal.addEventListener("abort", cancel, { once: true });
    window.addEventListener("message", ready);
    document.body.append(frame);
  });
}
