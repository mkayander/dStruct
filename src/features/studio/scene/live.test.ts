import { Line3, Vector3 } from "three";
import { afterEach, expect, it, vi } from "vitest";

import { visual } from "#/features/visualization/project";
import {
  type ObservationView,
  transition,
} from "#/features/visualization/transition";

import { liveStage } from "./live";

const calls = vi.hoisted(() => ({
  render: vi.fn(),
  dispose: vi.fn(),
  line: vi.fn(),
  light: vi.fn(),
  begin: vi.fn(),
}));
vi.mock(import("./art"), async (original) => {
  const art = await original();
  return {
    ...art,
    createArt: vi.fn().mockImplementation((host: HTMLElement) => {
      const canvas = document.createElement("canvas");
      host.append(canvas);
      return {
        ...calls,
        renderer: { domElement: canvas },
        resize: vi.fn(),
        balls: { put: vi.fn() },
        label: vi.fn(),
      };
    }),
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function setup(reduced = false) {
  vi.useFakeTimers();
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  vi.stubGlobal("matchMedia", () => motion);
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
    clientWidth: { value: 390 },
    clientHeight: { value: 228 },
  });
  const stage = liveStage(host, vi.fn(), vi.fn());
  const view = {
    azimuth: { current: 0 },
    cursor: 0,
    change: null,
    scrub: false,
  } satisfies ObservationView;
  const record = (id: number, fields: Record<string, unknown>) => ({
    $id: id,
    kind: "object",
    fields,
    more: false,
  });
  const leaf = record(2, { val: 3, next: null });
  const one = visual(record(1, { val: 2, next: null }))!;
  const two = visual(record(1, { val: 2, next: leaf }))!;
  const forward = { ...view, cursor: 1, change: transition(one, two, 1) };
  const backward = { ...view, cursor: 0, change: transition(two, one, 1) };
  stage.update(one, undefined, view);
  return { host, stage, one, two, forward, backward, motion };
}

it("keeps a directed link's moving head and halo on its line through camera changes and reverse", () => {
  const { host, stage, two, one, forward, backward } = setup();
  const distances: number[] = [];
  let segment: Line3;
  calls.line.mockImplementation(
    (start: Vector3, end: Vector3, _tone: number[], strength: number) => {
      if (strength === 0.85) segment = new Line3(start.clone(), end.clone());
    },
  );
  calls.light.mockImplementation(
    (
      left: number,
      up: number,
      depth: number,
      size: number,
      _tone: number[],
      strength: number,
    ) => {
      if ((size !== 0.22 || strength !== 1.5) && size !== 0.86) return;
      const point = new Vector3(left, up, depth);
      distances.push(
        segment
          .closestPointToPoint(point, true, new Vector3())
          .distanceTo(point),
      );
    },
  );
  stage.update(two, "1", forward);
  host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
  host.dispatchEvent(new KeyboardEvent("keydown", { key: "+" }));
  vi.advanceTimersByTime(180);
  const count = distances.length;
  expect(count).toBeGreaterThan(0);
  expect(forward.azimuth.current).toBeLessThan(0);
  stage.update(one, "1", backward);
  vi.advanceTimersByTime(48);
  expect(distances.length).toBeGreaterThan(count);
  expect(Math.max(...distances)).toBeLessThan(1e-5);
  stage.dispose();
});

it("cancels interrupted transitions, reuses a detached canvas on seek and releases all frame callbacks", () => {
  const { host, stage, one, two, forward, backward } = setup();
  const canvas = host.querySelector("canvas")!;
  stage.update(two, "1", forward);
  vi.advanceTimersByTime(90);
  stage.update(one, "1", backward);
  vi.advanceTimersByTime(45);
  stage.update(two, "1", { ...forward, scrub: true });
  expect(canvas.dataset.renderedCursor).toBe("1");
  stage.suspend();
  expect(host.querySelector("canvas")).toBeNull();
  stage.update(one, undefined, { ...backward, scrub: true });
  expect(host.querySelector("canvas")).toBe(canvas);
  vi.advanceTimersByTime(400);
  expect(canvas.dataset.renderedCursor).toBe("0");
  stage.dispose();
  const count = calls.render.mock.calls.length;
  vi.advanceTimersByTime(500);
  expect(calls.render).toHaveBeenCalledTimes(count);
  expect(calls.dispose).toHaveBeenCalledTimes(1);
});

it("restores the user's camera when returning from text to 3D", () => {
  const { host, stage, two, forward } = setup(true);
  stage.update(two, "1", forward);
  host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
  host.dispatchEvent(new KeyboardEvent("keydown", { key: "+" }));
  vi.advanceTimersByTime(32);
  const turned = forward.azimuth.current;
  const span = calls.begin.mock.lastCall?.[6];
  stage.dispose();
  const next = liveStage(host, vi.fn(), vi.fn());
  next.update(two, "1", forward);
  expect(forward.azimuth.current).toBeCloseTo(turned);
  expect(calls.begin.mock.lastCall?.[6]).toBeCloseTo(span);
  next.dispose();
});

it("finishes an active transition when reduced motion is enabled", () => {
  const { host, stage, two, forward, motion } = setup();
  const canvas = host.querySelector("canvas")!;
  stage.update(two, "1", forward);
  vi.advanceTimersByTime(48);
  expect(canvas.dataset.renderedCursor).toBe("0");
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  vi.advanceTimersByTime(20);
  expect(canvas.dataset.renderedCursor).toBe("1");
  const count = calls.render.mock.calls.length;
  vi.advanceTimersByTime(400);
  expect(calls.render).toHaveBeenCalledTimes(count);
  stage.dispose();
});

it("paints only the committed target under reduced motion", () => {
  const { stage, two, forward } = setup(true);
  calls.render.mockClear();
  stage.update(two, "1", forward);
  vi.advanceTimersByTime(800);
  expect(calls.render).toHaveBeenCalledTimes(1);
  stage.dispose();
});
