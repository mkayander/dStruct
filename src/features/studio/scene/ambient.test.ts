import { afterEach, expect, it, vi } from "vitest";

import { ambientClock } from "./ambient";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("limits idle paints and freezes offscreen, hidden and reduced-motion scenes", () => {
  vi.useFakeTimers();
  let intersect!: (visible: boolean) => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(observer: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = (isIntersecting) => observer([{ isIntersecting }]);
      }
      observe = vi.fn();
      disconnect = disconnect;
    },
  );
  const visibility = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const motion = Object.assign(new EventTarget(), { matches: false });
  const paint = vi.fn();
  const clock = ambientClock(document.body, motion as MediaQueryList, paint);

  vi.advanceTimersByTime(1000);
  expect(paint).not.toHaveBeenCalled();
  intersect(true);
  vi.advanceTimersByTime(1000);
  expect(paint.mock.calls.length).toBeGreaterThan(15);
  expect(paint.mock.calls.length).toBeLessThanOrEqual(24);
  const elapsed = clock.seconds;
  expect(elapsed).toBeCloseTo(1, 1);
  paint.mockClear();
  intersect(false);
  vi.advanceTimersByTime(1000);
  expect(clock.seconds).toBe(elapsed);
  visibility.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  intersect(true);
  vi.advanceTimersByTime(1000);
  expect(clock.seconds).toBe(elapsed);
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  visibility.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(1000);
  expect(clock.seconds).toBe(0);
  expect(paint).not.toHaveBeenCalled();
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  vi.advanceTimersByTime(100);
  expect(clock.seconds).toBeCloseTo(elapsed + 0.1, 1);
  expect(paint).toHaveBeenCalled();
  clock.dispose();
  expect(disconnect).toHaveBeenCalledOnce();
  paint.mockClear();
  motion.dispatchEvent(new Event("change"));
  document.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(1000);
  expect(paint).not.toHaveBeenCalled();
});
