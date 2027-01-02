import { execSync } from "child_process";

import {
  requestBenchmarkWithProgress,
  requestWorkerAction,
} from "#/features/codeRunner/lib/workers/codeExecWorkerInterface";

describe("codeExec.worker", () => {
  let worker: Worker;
  beforeAll(async () => {
    execSync(
      "pnpm exec esbuild src/features/codeRunner/lib/workers/codeExec.worker.ts --bundle --platform=browser --outfile=src/features/codeRunner/lib/workers/codeExec.worker.js",
    );
    worker = new Worker(new URL("codeExec.worker.ts", import.meta.url));
  }, 30_000);

  it("should run the code and return the result", async () => {
    const code = `
      function run() {
        return 2 + 2;
      }
      return run;`;
    const expectedResult = "4";

    const response = await requestWorkerAction(worker, "run", {
      type: "run",
      code: String(code),
      caseArgs: [],
      arrayStore: {},
      treeStore: {},
    });

    expect(response.type).toBe("run");
    expect(response.output).toBe(expectedResult);
  }, 15_000);

  it.each([1, 2, 3, 8])(
    "reports the measured samples for %s pure calls",
    async (count) => {
      const code = `
      function run() {
        return 2 + 2;
      }
      return run;`;

      const progress: number[][] = [];
      const response = await requestBenchmarkWithProgress(
        worker,
        {
          type: "benchmark",
          code: String(code),
          input: [],
          count,
        },
        (current, total) => progress.push([current, total]),
      );
      expect(progress).toEqual(
        Array.from({ length: count }, (_, index) => [index + 1, count]),
      );

      expect(response.type).toBe("benchmark");
      if (!response.results) throw new Error("Missing benchmark samples");
      expect(response.output).toBe("4");
      expect(response.results).toHaveLength(count);
      const ordered = response.results.toSorted((left, right) => left - right);
      expect(ordered[0]).toBeGreaterThanOrEqual(0);
      expect(response.averageTime).toBe(
        response.results.reduce(
          (sum: number, duration: number) => sum + duration,
          0,
        ) / response.results.length,
      );
      expect(response.medianTime).toBe(ordered[Math.floor(count * 0.5)]);
      expect(response.p75Time).toBe(ordered[Math.floor(count * 0.75)]);
      expect(response.p90Time).toBe(ordered[Math.floor(count * 0.9)]);
      expect(response.p95Time).toBe(ordered[Math.floor(count * 0.95)]);
      expect(response.p99Time).toBe(ordered[Math.floor(count * 0.99)]);
    },
  );

  it("should throw an error if the code is invalid", async () => {
    const code = `
      function run() {
        return JSON.parse("=>");
      }
      return run;`;

    try {
      await requestWorkerAction(worker, "run", {
        type: "run",
        code: String(code),
        caseArgs: [],
        arrayStore: {},
        treeStore: {},
      });
    } catch (error: unknown) {
      expect(error).toBeTruthy();
    }
  });

  it.each([1, 2, 3, 4])(
    "isolates nested mutable arguments and local state across %s benchmark iterations",
    async (count) => {
      const input = [[[1, 2]]];
      const response = await requestWorkerAction(worker, "benchmark", {
        type: "benchmark",
        code: "let count = 0; return rows => [++count, rows[0].reverse()];",
        input,
        count,
      });
      expect(response.output).toBe("[1, [2, 1]]");
      expect(response.results).toHaveLength(count);
      expect(input).toEqual([[[1, 2]]]);
      const fresh = await requestWorkerAction(worker, "run", {
        type: "run",
        code: "let count = 0; return () => [++count, [1,2].reverse()];",
        caseArgs: [],
        treeStore: {},
        arrayStore: {},
      });
      expect(fresh.output).toBe(response.output);
    },
  );

  it("recovers after a throwing benchmark without reporting a sample", async () => {
    const progress = vi.fn();
    await expect(
      requestBenchmarkWithProgress(
        worker,
        {
          type: "benchmark",
          code: 'return () => { throw new Error("failed sample"); };',
          input: [],
          count: 3,
        },
        progress,
      ),
    ).rejects.toMatchObject({ message: "failed sample" });
    expect(progress).not.toHaveBeenCalled();
    const fresh = await requestWorkerAction(worker, "run", {
      type: "run",
      code: "return () => 42;",
      caseArgs: [],
      arrayStore: {},
      treeStore: {},
    });
    expect(fresh.output).toBe("42");
  });

  afterAll(() => {
    worker.terminate();
  });
});
