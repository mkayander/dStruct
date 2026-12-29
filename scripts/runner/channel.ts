import { PROTOCOL_VERSION } from "../../src/features/sandbox/protocol";
import type {
  Job,
  Observation,
  Reply,
} from "../../src/features/sandbox/protocol";

type Assets = Record<string, ArrayBuffer>;
type Run = (job: Job) => void;
export function listen(
  language: Job["language"],
  boot: (assets: Assets) => Promise<Run>,
) {
  globalThis.onmessage = async ({ data }: MessageEvent<Assets>) => {
    globalThis.onmessage = null;
    try {
      const execute = await boot(data);
      globalThis.onmessage = ({ data: job }: MessageEvent<Job>) => {
        globalThis.onmessage = null;
        try {
          execute(job);
        } catch (error) {
          channel(job).fail(error);
        }
      };
      globalThis.postMessage({
        type: "initialized",
        language,
        version: PROTOCOL_VERSION,
      });
    } catch {
      globalThis.postMessage({ type: "unavailable" });
    }
  };
}

export function channel(job: Job) {
  const send = globalThis.postMessage.bind(globalThis);
  const common: Pick<Job, "id" | "version"> = {
    id: job.id,
    version: PROTOCOL_VERSION,
  };
  const utf8 = new TextEncoder();
  let events: Observation[] = [],
    count = 0,
    limited = false,
    consoleBytes = 0,
    bytes = 0;
  function flush() {
    if (!events.length) return;
    send({
      ...common,
      type: "batch",
      start: count - events.length,
      events,
    } satisfies Reply);
    events = [];
    bytes = 0;
  }
  return {
    record(step: Observation) {
      if (job.trace === false || limited) return;
      if (count >= 256) {
        limited = true;
        return;
      }
      const event = {
        ...step,
        scope: step.scope.slice(0, 100),
        value: step.value.slice(0, 2000),
      };
      const size = utf8.encode(JSON.stringify(event)).length;
      if (size > 31 * 1024) {
        limited = true;
        return;
      }
      if (event.kind === "output") {
        consoleBytes += size;
        if (consoleBytes > 65536) {
          limited = true;
          return;
        }
      }
      // Reserve space for the envelope, commas and message ID.
      if (bytes + size > 31 * 1024) flush();
      bytes += size;
      count++;
      events.push(event);
      if (count === 1 || events.length === 4) flush();
    },
    cut() {
      limited = true;
    },
    get full() {
      if (count >= 256) limited = true;
      return limited;
    },
    done(value: string, argumentsAfter: string, stdout?: string) {
      flush();
      send({
        ...common,
        type: "done",
        value,
        argumentsAfter,
        limited,
        ...(job.trace === false &&
        typeof stdout === "string" &&
        stdout.length > 0 &&
        stdout.length <= 2000
          ? { stdout }
          : {}),
      } satisfies Reply);
    },
    fail(error: unknown) {
      flush();
      send({
        ...common,
        type: "error",
        message: (error instanceof Error ? error.message : String(error)).slice(
          0,
          1000,
        ),
      } satisfies Reply);
    },
  };
}
