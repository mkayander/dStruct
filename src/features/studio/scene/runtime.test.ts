import { afterEach, expect, it, vi } from "vitest";

import { paint } from "./draw";
import { mountStage, type StageState } from "./runtime";
import { makeTrace } from "./traces";

vi.mock("./art", () => ({
  createArt: () => ({
    renderer: { domElement: document.createElement("canvas") },
    resize: vi.fn(),
    dispose: vi.fn(),
  }),
}));
vi.mock("./draw", () => ({ paint: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function setup(mode: number, reduced = false) {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () =>
    Object.assign(new EventTarget(), { matches: reduced }),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        private callback: (entries: { isIntersecting: boolean }[]) => void,
      ) {}
      observe() {
        this.callback([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  const host = document.createElement("div");
  Object.defineProperties(host, {
    clientWidth: { value: 360 },
    clientHeight: { value: 320 },
  });
  const notify = vi.fn<(status: StageState) => void>();
  const stage = mountStage(
    host,
    makeTrace(mode, 43),
    0,
    false,
    notify,
    vi.fn(),
  );
  function position() {
    const cursor = vi.mocked(paint).mock.lastCall![2];
    return cursor.idx + cursor.f;
  }
  return { stage, position, selected: () => notify.mock.lastCall![0].step };
}

it.each([0, 1, 2])(
  "renders intermediate positions both ways in scene %i, then stops drawing",
  (mode) => {
    const { stage, position, selected } = setup(mode);
    stage.step(1);
    expect(selected()).toBe(1);
    vi.advanceTimersByTime(96);
    const first = position();
    expect(first).toBeGreaterThan(0);
    vi.advanceTimersByTime(96);
    expect(position()).toBeGreaterThan(first);
    expect(position()).toBeLessThan(1);
    vi.advanceTimersByTime(704);
    expect(position()).toBe(1);
    stage.step(-1);
    expect(selected()).toBe(0);
    vi.advanceTimersByTime(96);
    expect(position()).toBeCloseTo(1 - first);
    vi.advanceTimersByTime(704);
    expect(position()).toBe(0);
    const count = vi.mocked(paint).mock.calls.length;
    vi.advanceTimersByTime(500);
    expect(paint).toHaveBeenCalledTimes(count);
    stage.dispose();
  },
);

it("retargets from the displayed fraction and cancels pending frames on scrub or disposal", () => {
  const { stage, position, selected } = setup(2);
  stage.step(1);
  vi.advanceTimersByTime(144);
  const before = position();
  stage.step(-1);
  expect(position()).toBe(before);
  vi.advanceTimersByTime(32);
  expect(position()).toBeLessThan(before);
  expect(position()).toBeGreaterThan(0);
  stage.step(1);
  stage.step(1);
  stage.step(1);
  expect(selected()).toBe(3);
  vi.advanceTimersByTime(750);
  expect(position()).toBe(3);
  stage.step(-1);
  stage.seek(5);
  vi.advanceTimersByTime(750);
  expect(position()).toBe(5);
  stage.step(-1);
  stage.dispose();
  vi.advanceTimersByTime(750);
  expect(position()).toBe(5);
});

it("steps instantly with reduced motion", () => {
  const { stage, position } = setup(0, true);
  stage.step(1);
  expect(position()).toBe(1);
  stage.step(-1);
  expect(position()).toBe(0);
  stage.dispose();
});
