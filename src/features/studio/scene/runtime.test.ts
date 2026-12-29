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
  return {
    host,
    stage,
    position,
    selected: () => notify.mock.lastCall![0].step,
  };
}

it.each([0, 1, 2])(
  "renders intermediate positions both ways in scene %i, then keeps only ambient motion",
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
    expect(vi.mocked(paint).mock.calls.length).toBeGreaterThan(count);
    expect(position()).toBe(0);
    expect(view().turn).toBe(0);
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

function view() {
  return vi.mocked(paint).mock.lastCall![3];
}

it.each(["step", "camera"])(
  "continues idle motion but locks orbit after %s",
  (interaction) => {
    const { stage, host, position } = setup(1);
    vi.advanceTimersByTime(500);
    expect(view().turn).toBeGreaterThan(0);
    expect(position()).toBe(0);
    if (interaction === "step") stage.step(1);
    else
      host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    vi.advanceTimersByTime(900);
    const { turn, clock } = view();
    const stopped = position();
    vi.advanceTimersByTime(600);
    expect(position()).toBe(stopped);
    expect(view().turn).toBe(turn);
    expect(view().clock).toBeGreaterThan(clock);
    stage.toggle();
    vi.advanceTimersByTime(128);
    expect(view().turn).toBe(turn);
    stage.pause();
    const paused = position();
    vi.advanceTimersByTime(500);
    expect(position()).toBe(paused);
    stage.dispose();
    const last = view();
    vi.advanceTimersByTime(500);
    expect(view()).toBe(last);
  },
);

it("does not paint idle frames with reduced motion", () => {
  const { stage } = setup(1, true);
  const last = view();
  vi.advanceTimersByTime(500);
  expect(view()).toBe(last);
  stage.dispose();
});

it("previews only the first and latest scrub positions and cancels pending sounds on mute", async () => {
  const starts = vi.fn();
  const connect = vi.fn().mockReturnThis();
  vi.stubGlobal(
    "AudioContext",
    class {
      state = "running";
      sampleRate = 48000;
      currentTime = 0;
      createBuffer(_channels: number, length: number) {
        return { length, getChannelData: () => new Float32Array(length) };
      }
      createBufferSource() {
        return {
          connect,
          stop: vi.fn(),
          buffer: { length: 0 },
          start() {
            starts(this.buffer.length);
          },
        };
      }
      createStereoPanner() {
        return { connect, pan: {} };
      }
      createGain() {
        return {
          connect,
          gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
        };
      }
      close() {}
    },
  );
  const { stage, selected } = setup(2, true);
  stage.seek(5);
  expect(starts).not.toHaveBeenCalled();
  await stage.audio();
  stage.seek(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(starts).toHaveBeenCalledTimes(1);
  for (const index of [2, 3, 4, 0]) {
    stage.seek(index);
    await vi.advanceTimersByTimeAsync(1);
  }
  expect(selected()).toBe(0);
  expect(starts).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60);
  expect(starts).toHaveBeenCalledTimes(2);
  expect(starts).toHaveBeenLastCalledWith(6240);
  stage.seek(2);
  await vi.advanceTimersByTimeAsync(1);
  await stage.audio();
  await vi.advanceTimersByTimeAsync(200);
  expect(starts).toHaveBeenCalledTimes(2);
  stage.dispose();
});
