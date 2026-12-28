import type {
  CodeBenchmarkRequest,
  CodeBenchmarkResponse,
  ExecWorkerInterface,
  WorkerRequestType,
  WorkerResponse,
} from "#/features/codeRunner/lib/workers/codeExec.worker";

export type BenchmarkProgressMessage = {
  type: "benchmark-progress";
  current: number;
  total: number;
};

function dispatchRequest<Type extends WorkerRequestType>(
  worker: Worker,
  type: Type,
  request: ExecWorkerInterface[Type]["request"],
  timeLimit: number,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal,
): Promise<ExecWorkerInterface[Type]["response"]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => fail(new Error("Worker time limit exceeded")),
      timeLimit,
    );
    function cleanup() {
      clearTimeout(timer);
      worker.removeEventListener("message", message);
      worker.removeEventListener("error", crash);
      worker.removeEventListener("messageerror", crash);
      signal?.removeEventListener("abort", cancel);
    }
    function fail(error: unknown) {
      cleanup();
      reject(error);
    }
    function cancel() {
      fail(new DOMException("Execution stopped", "AbortError"));
    }
    function crash() {
      fail(new Error("The execution worker stopped unexpectedly."));
    }
    function message(
      event: MessageEvent<WorkerResponse | BenchmarkProgressMessage>,
    ) {
      const data = event.data;
      if (data?.type === "benchmark-progress") {
        if (type === "benchmark") onProgress?.(data.current, data.total);
        return;
      }
      if (data?.type !== type) return;
      cleanup();
      if (data.error) reject(data.error);
      else resolve(data);
    }
    if (signal?.aborted) {
      cancel();
      return;
    }
    signal?.addEventListener("abort", cancel, { once: true });
    worker.addEventListener("error", crash);
    worker.addEventListener("messageerror", crash);
    worker.addEventListener("message", message);
    try {
      worker.postMessage(request);
    } catch (error) {
      fail(error);
    }
  });
}

export const requestWorkerAction = <Type extends WorkerRequestType>(
  worker: Worker,
  type: Type,
  request: ExecWorkerInterface[Type]["request"],
  signal?: AbortSignal,
) => dispatchRequest(worker, type, request, 60000, undefined, signal);

export const requestBenchmarkWithProgress = (
  worker: Worker,
  request: CodeBenchmarkRequest,
  onProgress: (current: number, total: number) => void,
  timeLimit = 60000,
  signal?: AbortSignal,
): Promise<CodeBenchmarkResponse> =>
  dispatchRequest(worker, "benchmark", request, timeLimit, onProgress, signal);
