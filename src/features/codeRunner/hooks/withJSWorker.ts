/** A worker belongs to exactly one execution, including the benchmark's iterations. */
export async function withJSWorker<Result>(
  task: (worker: Worker) => Promise<Result>,
) {
  const worker = new Worker(
    new URL("../lib/workers/codeExec.worker.ts", import.meta.url),
  );
  try {
    return await task(worker);
  } finally {
    worker.terminate();
  }
}
