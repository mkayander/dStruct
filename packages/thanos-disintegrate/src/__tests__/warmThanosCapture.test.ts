import { afterEach, describe, expect, it, vi } from "vitest";

const buildThanosCaptureMock = vi.fn();

vi.mock("../buildThanosCapture", () => ({
  buildThanosCapture: buildThanosCaptureMock,
}));

const { warmThanosCapture } = await import("../warmThanosCapture");

describe("warmThanosCapture", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it("does not leave an unhandled rejection when warm capture fails", async () => {
    vi.useFakeTimers();
    buildThanosCaptureMock.mockRejectedValue(new Error("capture failed"));

    const element = document.createElement("div");
    const cacheRef = { current: null };

    const cancelWarm = warmThanosCapture(element, cacheRef);
    await vi.runAllTimersAsync();

    expect(cacheRef.current).toBeNull();
    cancelWarm();
  });
});
