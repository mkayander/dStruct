import { expect, it } from "vitest";

import {
  challenge,
  elevation,
  optimum,
  progress,
  terrain,
  witness,
} from "./levels";

it("validates eight-neighbor cells and single-charge moves", () => {
  expect(optimum(4)).toBe(6);
  expect(challenge(4, [0, 1, 7, 13, 19, 24]).valid).toBe(true);
  expect(challenge(4, [0, 6]).valid).toBe(false);
  expect(challenge(5, [0, 5, 10, 15, 20, 21, 22, 23, 24]).valid).toBe(true);
  expect(challenge(5, [0, 5, 10, 11]).bad).toBe(11);
  expect(optimum(5)).toBe(8);
});
it("checks both sides of each water boundary", () => {
  for (const [level, time] of [
    [6, 16],
    [7, 7],
  ] as const) {
    expect(optimum(level)).toBe(time);
    expect(challenge(level, time).valid).toBe(true);
    expect(challenge(level, time + 1).valid).toBe(false);
    expect(witness(level, time + (level === 6 ? -1 : 1))).toEqual([]);
  }
  expect(terrain(7, 8).flat()[17]).toBe(1);
});
it("rejects corrupt progress", () => {
  for (const raw of [null, "{", '{"level":8,"mask":1}'])
    expect(progress(raw)).toEqual({ level: 0, mask: 0 });
  expect(progress('{"level":7,"mask":255}')).toEqual({ level: 7, mask: 255 });
});
it("ties elevation to water thresholds and the remaining barrier", () => {
  expect(elevation(6, 5, true, false)).toBeGreaterThan(
    elevation(6, 4, false, false),
  );
  expect(elevation(5, 10, true, false)).toBeGreaterThan(
    elevation(5, 10, true, true),
  );
  expect(elevation(7, 17, true, false)).toBeLessThan(
    elevation(7, 17, false, false),
  );
});
