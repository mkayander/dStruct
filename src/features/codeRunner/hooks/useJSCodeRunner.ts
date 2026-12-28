import { useCallback } from "react";

import type { ExecWorkerInterface } from "#/features/codeRunner/lib/workers/codeExec.worker";
import {
  requestBenchmarkWithProgress,
  requestWorkerAction,
} from "#/features/codeRunner/lib/workers/codeExecWorkerInterface";

import type { ExecutionResult } from "./useCodeExecution";
import { withJSWorker } from "./withJSWorker";

type RunParams = ExecWorkerInterface["run"]["request"];
type BenchmarkParams = ExecWorkerInterface["benchmark"]["request"];

export const useJSCodeRunner = () => {
  const runJSBenchmark = useCallback(
    async (
      codeInput: string,
      params: BenchmarkParams,
      signal: AbortSignal,
      onProgress?: (current: number, total: number) => void,
    ): Promise<ExecutionResult> => {
      const request = {
        type: "benchmark" as const,
        code: codeInput,
        input: params.input,
        count: params.count,
        structures: params.structures,
      };

      const result = await withJSWorker((worker) =>
        onProgress
          ? requestBenchmarkWithProgress(
              worker,
              request,
              onProgress,
              60000,
              signal,
            )
          : requestWorkerAction(worker, "benchmark", request, signal),
      );

      return {
        output: result.output || "",
        callstack: [],
        runtime: result.runtime,
        startTimestamp: result.workStartTime,
        error: result.error
          ? {
              name: result.error.name,
              message: result.error.message,
              stack: result.error.stack,
            }
          : undefined,
        benchmarkResults: result,
      };
    },
    [],
  );

  const runJSCode = useCallback(
    async (
      codeInput: string,
      params: RunParams,
      signal: AbortSignal,
    ): Promise<ExecutionResult> => {
      const result = await withJSWorker((worker) =>
        requestWorkerAction(
          worker,
          "run",
          {
            type: "run",
            code: codeInput,
            caseArgs: params.caseArgs,
            arrayStore: params.arrayStore,
            treeStore: params.treeStore,
          },
          signal,
        ),
      );

      return {
        output: result.output || "",
        callstack: result.callstack || [],
        runtime: result.runtime,
        startTimestamp: result.workStartTime,
        error: result.error
          ? {
              name: result.error.name,
              message: result.error.message,
              stack: result.error.stack,
            }
          : undefined,
      };
    },
    [],
  );

  return { runJSBenchmark, runJSCode };
};
