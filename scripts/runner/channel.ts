import type {
  Job,
  Observation,
  Reply,
} from "../../src/features/sandbox/protocol";

export type Start = { request: Job; assets: Record<string, ArrayBuffer> };
export function channel(job: Job) {
  const send = globalThis.postMessage.bind(globalThis);
  const common = { id: job.id, version: 1 as const };
  let events: Observation[] = [],
    count = 0,
    limited = false;
  function flush() {
    if (events.length === 0) return;
    send({
      ...common,
      type: "batch",
      start: count - events.length,
      events,
    } satisfies Reply);
    events = [];
  }
  return {
    record(step: Observation) {
      if (count >= 256) {
        limited = true;
        return;
      }
      count++;
      events.push({
        ...step,
        scope: step.scope.slice(0, 100),
        value: step.value.slice(0, 2000),
      });
      if (count === 1 || events.length === 4) flush();
    },
    get full() {
      if (count >= 256) limited = true;
      return limited;
    },
    done(value: string) {
      flush();
      send({
        ...common,
        type: "done",
        value: value.slice(0, 4096),
        limited,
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
