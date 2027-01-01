import { execSync } from "child_process";

import { requestWorkerAction } from "#/features/codeRunner/lib/workers/codeExecWorkerInterface";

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

  it("should run the benchmark and return the results", async () => {
    const code = `
      function run() {
        return 2 + 2;
      }
      return run;`;

    const response = await requestWorkerAction(worker, "benchmark", {
      type: "benchmark",
      code: String(code),
      input: [],
      count: 8,
    });

    expect(response.type).toBe("benchmark");
    if (!response.results) throw new Error("Missing benchmark samples");
    expect(response.averageTime).toBeLessThan(1);
    expect(response.averageTime).toBe(
      response.results.reduce(
        (sum: number, duration: number) => sum + duration,
        0,
      ) / response.results.length,
    );
    expect(response.medianTime).toBeLessThan(1);
    expect(response.p75Time).toBeLessThan(1);
    expect(response.p90Time).toBeLessThan(1);
    expect(response.p95Time).toBeLessThan(1);
    expect(response.p99Time).toBeLessThan(1);
  });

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

  it.each([3, 4])(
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

  afterAll(() => {
    worker.terminate();
  });
});
