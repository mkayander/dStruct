import type { ExecutionResult } from "#/features/codeRunner/hooks/useCodeExecution";
import { PythonRunner } from "#/features/codeRunner/lib/pythonRunner";
import type {
  PythonWorkerInMessage,
  PythonWorkerOutMessage,
} from "#/features/codeRunner/lib/workers/pythonExec.worker.types";

class MockPythonWorker
  extends EventTarget
  implements
    Pick<
      Worker,
      "postMessage" | "terminate" | "addEventListener" | "removeEventListener"
    >
{
  terminated = false;

  onerror: Worker["onerror"] = null;
  onmessage: Worker["onmessage"] = null;
  onmessageerror: Worker["onmessageerror"] = null;

  postMessage(msg: PythonWorkerInMessage) {
    setTimeout(() => {
      if (this.terminated) return;

      if (msg.type === "INIT") {
        const response: PythonWorkerOutMessage = { type: "READY" };
        this.dispatchEvent(new MessageEvent("message", { data: response }));
        return;
      }

      if (msg.type === "RUN") {
        const result: ExecutionResult = {
          output: "",
          callstack: [],
          runtime: 0,
          startTimestamp: 0,
        };
        this.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "RUN_RESULT",
              requestId: msg.requestId,
              result,
            } satisfies PythonWorkerOutMessage,
          }),
        );
        return;
      }

      if (msg.type === "FORMAT") {
        this.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "FORMAT_RESULT",
              requestId: msg.requestId,
              formatted: `${msg.code}\n# fmt`,
            } satisfies PythonWorkerOutMessage,
          }),
        );
      }
    }, 5);
  }

  terminate() {
    this.terminated = true;
  }

  addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void {
    super.addEventListener(type, callback, options);
  }

  removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ): void {
    super.removeEventListener(type, callback, options);
  }
}

class HangingInitWorker
  extends EventTarget
  implements
    Pick<
      Worker,
      "postMessage" | "terminate" | "addEventListener" | "removeEventListener"
    >
{
  onerror: Worker["onerror"] = null;
  onmessage: Worker["onmessage"] = null;
  onmessageerror: Worker["onmessageerror"] = null;

  postMessage(_msg: PythonWorkerInMessage) {
    // Deliberately never responds — simulates slow Pyodide init.
  }

  terminate() {}

  addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void {
    super.addEventListener(type, callback, options);
  }

  removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ): void {
    super.removeEventListener(type, callback, options);
  }
}

describe("PythonRunner.release", () => {
  it("settles an interrupted run and accepts the next run immediately", async () => {
    const runner = new PythonRunner();
    const worker = new MockPythonWorker();
    await runner.init({ workerFactory: () => worker });
    const running = runner.run("pass");
    await Promise.resolve();
    runner.release();
    expect(worker.terminated).toBe(true);
    await expect(running).resolves.toMatchObject({
      error: { name: "AbortError" },
    });
    await runner.init({ workerFactory: () => new MockPythonWorker() });
    expect((await runner.run("pass")).error).toBeUndefined();
    runner.dispose();
  });

  it("rejects in-flight init when playground Activity hides", async () => {
    const runner = new PythonRunner();
    const initPromise = runner.init({
      workerFactory: () => new HangingInitWorker(),
    });

    runner.release();

    await expect(initPromise).rejects.toThrow(/released/i);
    expect(runner.isReady).toBe(false);

    await runner.init({ workerFactory: () => new MockPythonWorker() });
    expect(runner.isReady).toBe(true);

    runner.dispose();
  });
});

describe("PythonRunner.formatCode", () => {
  it("returns formatted source from worker FORMAT_RESULT", async () => {
    const runner = new PythonRunner();
    await runner.init({ workerFactory: () => new MockPythonWorker() });

    const { formatted, error } = await runner.formatCode("x = 1", 10_000);

    expect(error).toBeNull();
    expect(formatted).toBe("x = 1\n# fmt");

    runner.dispose();
  });

  it("release resets worker so init can warm again after Activity hide", async () => {
    const runner = new PythonRunner();
    await runner.init({ workerFactory: () => new MockPythonWorker() });
    expect(runner.isReady).toBe(true);

    runner.release();
    expect(runner.isReady).toBe(false);

    await runner.init({ workerFactory: () => new MockPythonWorker() });
    expect(runner.isReady).toBe(true);

    runner.dispose();
  });
});
