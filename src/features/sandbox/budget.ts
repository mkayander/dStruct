import type { Reply } from "./protocol";

// Check the serialized envelope again at each trust boundary. UTF-16
// character counts alone do not bound escaped or multi-byte payloads.
export function traceBudget() {
  const encoder = new TextEncoder();
  let next = 0;
  let outputBytes = 0;
  return (batch: Extract<Reply, { type: "batch" }>) => {
    if (
      batch.start !== next ||
      next + batch.events.length > 256 ||
      encoder.encode(JSON.stringify(batch)).length > 32 * 1024
    )
      return false;
    for (const step of batch.events) {
      if (step.kind === "output")
        outputBytes += encoder.encode(JSON.stringify(step)).length;
    }
    if (outputBytes > 64 * 1024) return false;
    next += batch.events.length;
    return true;
  };
}
