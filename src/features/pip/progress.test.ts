import { expect, it } from "vitest";

import { nextGoal, parseProgress } from "./progress";

it("keeps checked wins distinct from incomplete or corrupt records", () => {
  for (const raw of [
    null,
    "{}",
    "broken",
    '{"level":0,"mask":256}',
    '{"level":8,"mask":1}',
  ])
    expect(parseProgress(raw)).toBeUndefined();
  expect(parseProgress('{"level":7,"mask":128}')).toEqual({
    level: 7,
    mask: 128,
  });
});
it("offers the next unfinished level and wraps after the last", () => {
  expect(nextGoal(0, 1)).toBe(1);
  expect(nextGoal(0, 3)).toBe(2);
  expect(nextGoal(7, 129)).toBe(1);
  expect(nextGoal(7, 255)).toBe(0);
});
