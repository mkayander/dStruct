import { traceBudget } from "./budget";
import {
  type Job,
  type Observation,
  PROTOCOL_VERSION,
  requestSchema,
  responseSchema,
} from "./protocol";

const local = "http://localhost:3113";
// Timing only on the two-origin local harness. Never include user data.
function timing(name: string) {
  if (location.origin === local) {
    performance.clearMarks?.(name);
    performance.mark?.(name);
  }
}
const production = "https://dstruct.pro";

type Permission = {
  version?: number;
  languages?: string[];
  tracing?: boolean;
  graphics?: boolean;
};
let lease: { release: Permission; until: number } | undefined;

// Read only release switches, in parallel with a blank VM. No source, inputs,
// job ID or results are included. No round trip when a warm VM is claimed.
async function admission(signal: AbortSignal) {
  if (lease && lease.until > Date.now() + 30000) return lease;
  const until = Date.now() + 60000;
  const response = await fetch("/api/sandbox/availability", {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal,
  });
  const release: Permission = response.ok ? await response.json() : {};
  const result = { release, until };
  if (
    !signal.aborted &&
    release?.version === PROTOCOL_VERSION &&
    Array.isArray(release.languages)
  )
    lease = result;
  return result;
}

// Preparation starts one empty VM. A frame is never returned to a pool.
export function prepare(
  language: Job["language"],
  notify?: (message: string) => void,
) {
  if (location.origin !== local && location.origin !== production)
    throw Error("The isolated host is unavailable here.");
  const origin =
    location.origin === local
      ? "http://127.0.0.1:4174"
      : "https://dstruct-runner.vercel.app";
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.title = "Isolated execution";
  frame.referrerPolicy = "no-referrer";
  if (window.crossOriginIsolated)
    frame.allow = "cross-origin-isolated " + origin;
  frame.hidden = true;
  frame.src = origin + "/#" + language;
  const permission = new AbortController();
  const check =
    location.origin === production
      ? admission(permission.signal).catch(() => null)
      : null;
  let release: Permission | undefined;
  // Timers can be throttled while the tab is hidden. Also check the
  // deadline on claim so a resumed tab never reuses a stale interpreter.
  let expires = Date.now() + 30000;
  let initialized = false,
    closed = false,
    claimed = false;
  let onReady: (() => void) | undefined;
  let onFailure: ((message: string) => void) | undefined;
  let timer = setTimeout(
    () => fail("The isolated runner did not respond."),
    30000,
  );
  function close() {
    if (closed) return;
    closed = true;
    permission.abort();
    clearTimeout(timer);
    window.removeEventListener("message", ready);
    window.removeEventListener("pagehide", leave);
    frame.remove();
  }
  function fail(message: string) {
    if (closed) return;
    close();
    if (onFailure) onFailure(message);
    else notify?.(message);
  }
  function leave() {
    fail("Stopped");
  }
  async function ready(event: MessageEvent) {
    if (
      event.source !== frame.contentWindow ||
      event.origin !== origin ||
      closed
    )
      return;
    if (event.data?.type === "unavailable") {
      fail("Runtime unavailable. Retry or switch languages.");
      return;
    }
    if (
      event.data?.type !== "ready" ||
      event.data.version !== PROTOCOL_VERSION ||
      event.data.language !== language
    ) {
      fail("Incompatible runner.");
      return;
    }
    window.removeEventListener("message", ready);
    expires = Date.now() + 75000;
    if (check) {
      const approval = await check;
      if (closed) return;
      if (
        !approval ||
        approval.release?.version !== PROTOCOL_VERSION ||
        !Array.isArray(approval.release.languages) ||
        !approval.release.languages.includes(language) ||
        approval.until <= Date.now()
      ) {
        fail("Sandbox settings changed. Reload before running.");
        return;
      }
      // A stale frame, a missing worker capability or soft navigation from
      // an ordinary document must never receive hosted guest source.
      if (
        !window.crossOriginIsolated ||
        event.data.interruptible !== true ||
        (language === "python" && event.data.pythonProfile !== "algorithms-v1")
      ) {
        fail("Isolated execution unavailable. Reload or switch browsers.");
        return;
      }
      release = approval.release;
      expires = Math.min(expires, approval.until);
    }
    timing("sandbox-ready");
    initialized = true;
    clearTimeout(timer);
    timer = setTimeout(
      () => fail("Prepared runtime expired."),
      expires - Date.now(),
    );
    if (onReady) onReady();
    else notify?.("Ready");
  }
  window.addEventListener("message", ready);
  window.addEventListener("pagehide", leave, { once: true });
  document.body.append(frame);
  return {
    close,
    language,
    get available() {
      return !closed && !claimed && Date.now() < expires;
    },
    claim(start: () => void, reject: (message: string) => void) {
      if (closed || claimed) {
        reject("Runtime unavailable.");
        return;
      }
      claimed = true;
      onFailure = reject;
      onReady = () => {
        clearTimeout(timer);
        start();
      };
      if (initialized) onReady();
    },
    allows(job: Job, graphics: boolean) {
      return (
        !check ||
        (Date.now() < expires &&
          !!release &&
          (job.trace === false || release.tracing === true) &&
          (!graphics || release.graphics === true))
      );
    },
    send(job: Job, port: MessagePort) {
      if (
        closed ||
        !initialized ||
        !claimed ||
        !frame.contentWindow ||
        job.language !== language
      )
        throw Error("Runtime unavailable.");
      frame.contentWindow.postMessage(job, origin, [port]);
    },
  };
}

type Options = {
  prepared?: ReturnType<typeof prepare>;
  graphics?: boolean;
  onStart?: () => void;
};
export function execute(
  input: Job,
  signal: AbortSignal,
  onBatch: (events: Observation[]) => void,
  options: Options = {},
) {
  return new Promise<{
    value: string;
    argumentsAfter: string;
    stdout?: string;
    limited: boolean;
  }>((resolve, reject) => {
    const prepared = options.prepared;
    const parsed = requestSchema.safeParse(input);
    if (!parsed.success || signal.aborted) {
      if (prepared?.available) prepared.close();
      if (!parsed.success) throw parsed.error;
      throw Error("Stopped");
    }
    const job = parsed.data;
    if (prepared?.available && prepared.language !== job.language)
      prepared.close();
    const runtime =
      prepared?.available && prepared.language === job.language
        ? prepared
        : prepare(job.language);
    const channel = new MessageChannel();

    const acceptBatch = traceBudget(job);
    let cancelling = false;
    let sent = false,
      finished = false;
    let timer: ReturnType<typeof setTimeout>;
    function cleanup() {
      finished = true;
      clearTimeout(timer);

      signal.removeEventListener("abort", cancel);
      channel.port1.close();
      if (!sent) channel.port2.close();
      timing("sandbox-dispose");
      runtime.close();
    }
    function fail(message: string) {
      if (finished) return;
      cleanup();
      reject(new Error(message));
    }
    function cancel() {
      if (!sent) {
        fail("Stopped");
        return;
      }
      // The UI clears immediately. Keep the port alive just long enough for
      // the frame to terminate a busy worker before its document is detached.
      cancelling = true;
      clearTimeout(timer);
      timer = setTimeout(() => fail("Stopped"), 100);
      channel.port1.postMessage({ type: "cancel" });
    }
    function send() {
      try {
        if (!runtime.allows(job, !!options.graphics)) {
          fail("Sandbox settings changed. Reload before running.");
          return;
        }
        if (finished) return;
        clearTimeout(timer);
        timer = setTimeout(() => fail("Execution timed out."), 6000);
        runtime.send(job, channel.port2);
        sent = true;
        options.onStart?.();
      } catch {
        fail("Runtime unavailable. Please retry.");
      }
    }
    channel.port1.onmessage = (message) => {
      if (finished || !sent) return;
      if (cancelling) {
        if (message.data?.type !== "batch") fail("Stopped");
        return;
      }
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
        if (job.trace === false || !acceptBatch(data)) {
          fail("Invalid trace sequence.");
          return;
        }
        if (!data.start) timing("sandbox-first-batch");
        try {
          onBatch(data.events);
        } catch {
          fail("Could not read the recorded steps.");
        }
        return;
      }
      cleanup();
      resolve({
        value: data.value,
        argumentsAfter: data.argumentsAfter,
        stdout: job.trace === false ? data.stdout : undefined,
        limited: data.limited,
      });
    };
    channel.port1.onmessageerror = () => fail("Unreadable runner message.");
    signal.addEventListener("abort", cancel, { once: true });
    runtime.claim(send, fail);
  });
}
