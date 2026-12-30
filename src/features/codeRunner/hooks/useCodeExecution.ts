"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { generate } from "short-uuid";

import { selectCaseArguments } from "#/entities/argument/model/caseSlice";
import { callstackSlice } from "#/features/callstack/model/callstackSlice";
import { createPythonRuntimeArgs } from "#/features/codeRunner/lib";
import { syncSolutionParameterNamesFromCode } from "#/features/codeRunner/lib/syncSolutionParameterNames";
import type { CodeBenchmarkResponse } from "#/features/codeRunner/lib/workers/codeExec.worker";
import { benchmarkSlice } from "#/features/codeRunner/model/benchmarkSlice";
import { lessonLine, lessonSlug } from "#/features/studio/lesson";
import { resetStructuresState } from "#/features/treeViewer/lib";
import { throttleWithRAF } from "#/shared/lib";
import { useSnackbar } from "#/shared/ui/providers/ClientSnackbarProvider";
import { useAppStore } from "#/store/hooks";

import { reviewedExpectation } from "../lib/checkResult";
import { pythonRunner } from "../lib/pythonRunner";
import { useBenchmarkProgressSnackbar } from "./useBenchmarkProgressSnackbar";
import { useJSCodeRunner } from "./useJSCodeRunner";
import { usePythonCodeRunner } from "./usePythonCodeRunner";

/** Delay after 100% so the progress bar animation completes before snackbar closes. */
const BENCHMARK_PROGRESS_COMPLETE_DELAY_MS = 400;

class ExecutionError extends Error {
  constructor(errorData: ExecutionResult["error"]) {
    if (!errorData) throw new Error("No error data provided");

    super(errorData.message);
    this.name = errorData.name;
    this.stack = errorData.stack;
  }
}

export type ProgrammingLanguage = "javascript" | "python";

// Common interface for execution results across all languages
export interface ExecutionResult {
  output: string;
  expected?: string;
  checkedSlug?: string;
  callstack: any[];
  runtime: number;
  startTimestamp: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  /** Benchmark-specific data (only present when running benchmark) */
  benchmarkResults?: CodeBenchmarkResponse;
}

export const isLanguageValid = (value: unknown): value is ProgrammingLanguage =>
  ["javascript", "python"].includes(String(value));

// Maps language to the corresponding code field in the store
export const getCodeKey = (language: ProgrammingLanguage | "") => {
  switch (language) {
    default:
    case "javascript":
      return "code";
    case "python":
      return "pythonCode";
  }
};

export const toErrorInfo = (
  errorValue: unknown,
): { name: string; message: string; stack?: string } => {
  if (
    errorValue !== null &&
    typeof errorValue === "object" &&
    "name" in errorValue &&
    typeof errorValue.name === "string" &&
    "message" in errorValue &&
    typeof errorValue.message === "string"
  ) {
    return {
      name: errorValue.name,
      message: errorValue.message,
      stack:
        "stack" in errorValue && typeof errorValue.stack === "string"
          ? errorValue.stack
          : undefined,
    };
  }
  return {
    name: "Error",
    message:
      typeof errorValue === "string"
        ? errorValue
        : "An unexpected error occurred",
  };
};

export const useCodeExecution = (
  codeInput: string,
  language: ProgrammingLanguage,
  projectSlug: string,
) => {
  const dispatch = useDispatch();
  const store = useAppStore();
  const { enqueueSnackbar } = useSnackbar();
  const [isProcessing, setIsProcessing] = useState(false);

  const { runJSCode, runJSBenchmark } = useJSCodeRunner();
  const { runPythonCode } = usePythonCodeRunner();

  useBenchmarkProgressSnackbar();

  const throttledBenchmarkProgress = useMemo(
    () =>
      throttleWithRAF((current: number, total: number) => {
        dispatch(benchmarkSlice.actions.setProgress({ current, total }));
      }),
    [dispatch],
  );

  useEffect(
    () => () => {
      throttledBenchmarkProgress.cancel();
    },
    [throttledBenchmarkProgress],
  );

  // Handles execution errors and updates Redux store accordingly
  const handleExecutionError = useCallback(
    (errorValue: unknown, startTimestamp: number) => {
      const runtime = performance.now() - startTimestamp;
      const errorInfo = toErrorInfo(errorValue);

      dispatch(
        callstackSlice.actions.addOne({
          id: generate(),
          timestamp: performance.now(),
          name: "error",
        }),
      );
      dispatch(
        callstackSlice.actions.setStatus({
          isReady: true,
          error: errorInfo,
          result: null,
          runtime,
          startTimestamp,
          lastRunCodeSource: null,
          codeModifiedSinceRun: true,
        }),
      );

      if (!(errorValue instanceof ExecutionError)) {
        enqueueSnackbar(errorInfo.message, { variant: "error" });
        console.error("Execution error:", errorValue);
      } else {
        console.warn(errorValue);
      }
    },
    [dispatch, enqueueSnackbar],
  );

  // Updates Redux store with successful execution results
  const handleExecutionResult = useCallback(
    (result: ExecutionResult, mainThreadStartTimestamp: number) => {
      if (result.error) {
        handleExecutionError(
          new ExecutionError(result.error),
          mainThreadStartTimestamp,
        );
        return;
      }

      // Baseline must match frame timestamps: JS worker uses performance.now();
      // Python uses Unix epoch ms. CallstackTable shows (frame.timestamp - this).
      const startTimestampForCallstack = Number.isFinite(result.startTimestamp)
        ? result.startTimestamp
        : mainThreadStartTimestamp;

      dispatch(
        callstackSlice.actions.setStatus({
          isReady: true,
          error: null,
          result: String(result.output),
          expected: result.expected,
          checkedSlug: result.checkedSlug,
          frames: result.callstack,
          runtime: result.runtime,
          startTimestamp: startTimestampForCallstack,
          benchmarkResults: result.benchmarkResults,
          lastRunCodeSource: codeInput,
          codeModifiedSinceRun: false,
        }),
      );
      const line =
        result.checkedSlug === lessonSlug &&
        result.expected === "[1,3,2,7,6,5,4]"
          ? lessonLine(codeInput)
          : undefined;
      const checkpoint = line
        ? result.callstack.findLastIndex((frame) => frame.source?.line === line)
        : -1;
      if (checkpoint >= 0) {
        dispatch(callstackSlice.actions.setIsPlaying(false));
        dispatch(callstackSlice.actions.setFrameIndex(checkpoint));
      } else dispatch(callstackSlice.actions.setIsPlaying(true));
    },
    [codeInput, dispatch, handleExecutionError],
  );

  const active = useRef<{
    controller: AbortController;
    language: ProgrammingLanguage;
  } | null>(null);
  const stop = useCallback(() => {
    const request = active.current;
    if (!request) return;
    active.current = null;
    request.controller.abort();
    if (request.language === "python") pythonRunner.release();
    throttledBenchmarkProgress.cancel();
    dispatch(benchmarkSlice.actions.clearProgress());
    dispatch(callstackSlice.actions.removeAll());
    setIsProcessing(false);
  }, [dispatch, throttledBenchmarkProgress]);
  // Stop work on route exit, including Activity hide.
  useEffect(() => stop, [stop]);

  // Core execution wrapper that handles state cleanup, timing, and error handling
  const processTask = useCallback(
    async (task: (signal: AbortSignal) => Promise<ExecutionResult>) => {
      if (active.current) return;
      const controller = new AbortController();
      active.current = { controller, language };
      setIsProcessing(true);
      let generation: number | undefined;
      try {
        // Clear the callstack before running
        dispatch(callstackSlice.actions.removeAll());
        resetStructuresState(dispatch);

        const startTimestamp = performance.now();
        generation = store.getState().callstack.resetVersion;
        const result = await task(controller.signal);
        if (controller.signal.aborted) return;
        if (generation !== store.getState().callstack.resetVersion) return;
        handleExecutionResult(result, startTimestamp);
        return result;
      } catch (error) {
        if (controller.signal.aborted) return;
        if (
          generation === undefined ||
          generation === store.getState().callstack.resetVersion
        )
          handleExecutionError(error, performance.now());
      } finally {
        if (active.current?.controller === controller) {
          active.current = null;
          setIsProcessing(false);
        }
      }
    },
    [dispatch, store, handleExecutionResult, handleExecutionError, language],
  );

  // Executes code based on selected language
  const runCode = useCallback(
    () =>
      processTask(async (signal) => {
        syncSolutionParameterNamesFromCode(dispatch, language, codeInput);

        const state = store.getState();
        const caseArgs = selectCaseArguments(state);
        const expected = reviewedExpectation(
          projectSlug,
          caseArgs,
          state.treeNode,
        );
        if (language === "javascript") {
          const arrayStore = state.arrayStructure;
          const treeStore = state.treeNode;
          const result = await runJSCode(
            codeInput,
            {
              type: "run",
              code: codeInput,
              caseArgs,
              arrayStore,
              treeStore,
            },
            signal,
          );
          return { ...result, expected, checkedSlug: projectSlug };
        } else {
          const args = createPythonRuntimeArgs(caseArgs, {
            treeNode: state.treeNode,
          });
          return {
            ...(await runPythonCode(codeInput, args)),
            expected,
            checkedSlug: projectSlug,
          };
        }
      }),
    [
      codeInput,
      dispatch,
      language,
      processTask,
      projectSlug,
      runJSCode,
      runPythonCode,
      store,
    ],
  );

  // Runs performance benchmark (JavaScript only)
  const runBenchmark = useCallback(
    () =>
      processTask(async (signal) => {
        if (language === "javascript") {
          const state = store.getState();
          const caseArgs = selectCaseArguments(state);
          const count = 128;
          const params = {
            type: "benchmark" as const,
            code: codeInput,
            input: [],
            structures: {
              caseArgs,
              treeStore: state.treeNode,
              arrayStore: state.arrayStructure,
            },
            count,
          };
          dispatch(
            benchmarkSlice.actions.setProgress({ current: 0, total: count }),
          );
          try {
            const result = await runJSBenchmark(
              codeInput,
              params,
              signal,
              throttledBenchmarkProgress,
            );
            if (signal.aborted) return result;
            dispatch(
              benchmarkSlice.actions.setProgress({
                current: count,
                total: count,
              }),
            );
            setTimeout(() => {
              if (!signal.aborted && !active.current)
                dispatch(benchmarkSlice.actions.clearProgress());
            }, BENCHMARK_PROGRESS_COMPLETE_DELAY_MS);
            return result;
          } catch (error) {
            setTimeout(() => {
              if (!signal.aborted && !active.current)
                dispatch(benchmarkSlice.actions.clearProgress());
            }, BENCHMARK_PROGRESS_COMPLETE_DELAY_MS);
            throw error;
          }
        }
        throw new Error("Benchmark not supported for Python");
      }),
    [
      codeInput,
      dispatch,
      language,
      processTask,
      runJSBenchmark,
      store,
      throttledBenchmarkProgress,
    ],
  );

  return { isProcessing, runCode, runBenchmark, stop };
};
