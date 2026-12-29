import type { Job, Reply } from "./protocol";

// Check the serialized envelope again at each trust boundary. UTF-16
// character counts alone do not bound escaped or multi-byte payloads.
export function traceBudget(job?: Pick<Job, "code" | "language">) {
  const lines = job?.code.split(
    job.language === "javascript" ? /\r\n|[\n\r\u2028\u2029]/ : /\r\n|[\n\r]/,
  );
  function valid(line: number, column?: number) {
    if (!lines) return true;
    if (!line) return column === undefined;
    const source = lines[line - 1];
    return (
      source !== undefined &&
      (column === undefined || column <= source.length + 1)
    );
  }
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
      if (
        !valid(step.line, step.column) ||
        (step.endColumn !== undefined && step.endLine === undefined) ||
        (!step.line && step.endLine !== undefined) ||
        (step.callLine !== undefined && !valid(step.callLine)) ||
        (step.endLine !== undefined &&
          (step.endLine < step.line || !valid(step.endLine, step.endColumn))) ||
        (step.endLine === step.line &&
          step.column !== undefined &&
          step.endColumn !== undefined &&
          step.column > step.endColumn)
      )
        return false;
      if (step.kind === "output")
        outputBytes += encoder.encode(JSON.stringify(step)).length;
    }
    if (outputBytes > 64 * 1024) return false;
    next += batch.events.length;
    return true;
  };
}
