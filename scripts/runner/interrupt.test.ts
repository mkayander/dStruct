import { afterEach, expect, test, vi } from "vitest";

import { startWorker } from "./channel";

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([
  "not isolated",
  "unavailable",
  "clone refused",
  "unshared page",
  "allocation denied",
  "no atomics",
])("starts without shared memory when %s", (condition) => {
  vi.stubGlobal("crossOriginIsolated", condition !== "not isolated");
  if (condition === "no atomics") vi.stubGlobal("Atomics", undefined);
  if (
    condition === "unavailable" ||
    condition === "unshared page" ||
    condition === "allocation denied"
  ) {
    vi.stubGlobal("SharedArrayBuffer", undefined);
    vi.stubGlobal(
      "WebAssembly",
      condition === "unavailable"
        ? undefined
        : {
            Memory: class {
              buffer = new ArrayBuffer(65536);
              constructor() {
                if (condition === "allocation denied") throw new RangeError();
              }
            },
          },
    );
  }
  const assets = { runtime: new ArrayBuffer(16) };
  const postMessage = vi.fn();
  if (condition === "clone refused")
    postMessage.mockImplementationOnce(() => {
      throw new DOMException("Unsupported", "DataCloneError");
    });
  expect(startWorker({ postMessage }, assets)).toBeUndefined();
  expect(postMessage).toHaveBeenLastCalledWith(assets, [assets.runtime]);
  expect(postMessage).toHaveBeenCalledTimes(
    condition === "clone refused" ? 2 : 1,
  );
});

test.each(["native", "shared wasm"])(
  "SIGINT stays private to one worker and never transfers with the v3 assets (%s)",
  (mode) => {
    if (mode === "shared wasm") vi.stubGlobal("SharedArrayBuffer", undefined);
    vi.stubGlobal("crossOriginIsolated", true);
    function prepare() {
      const postMessage = vi.fn();
      const assets = { "pyodide-lock.json": new ArrayBuffer(16) };
      const stop = startWorker({ postMessage }, assets);
      const [bootstrap, transfer] = postMessage.mock.calls[0]!;
      expect(bootstrap["pyodide-lock.json"]).toBe(assets["pyodide-lock.json"]);
      expect(bootstrap.interrupt.byteLength).toBe(1);
      expect(bootstrap.interrupt.buffer.byteLength).toBe(
        mode === "native" ? 1 : 65536,
      );
      expect(transfer).toEqual(Object.values(assets));
      const received = structuredClone(bootstrap, { transfer });
      expect(received["pyodide-lock.json"].byteLength).toBe(16);
      return {
        stop,
        interrupt: received.interrupt as Uint8Array<SharedArrayBuffer>,
      };
    }
    const first = prepare();
    const next = prepare();
    expect(Atomics.load(first.interrupt, 0)).toBe(0);
    first.stop!();
    expect(Atomics.load(first.interrupt, 0)).toBe(2);
    expect(Atomics.load(next.interrupt, 0)).toBe(0);
  },
);
