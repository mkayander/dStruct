import { expect, it } from "vitest";

import { pairHandoff } from "./draw";

it("switches the highlighted pair only at zero opacity after a swap settles", () => {
  expect(pairHandoff(0)).toEqual({ incoming: false, opacity: 1, progress: 0 });
  expect(pairHandoff(0.7).opacity).toBeCloseTo(0.5);
  expect(pairHandoff(0.79999).progress).toBeCloseTo(1);
  expect(pairHandoff(0.79999).opacity).toBeCloseTo(0);
  expect(pairHandoff(0.8)).toEqual({ incoming: true, opacity: 0, progress: 0 });
  expect(pairHandoff(0.9).opacity).toBeCloseTo(0.5);
  expect(pairHandoff(1)).toEqual({ incoming: true, opacity: 1, progress: 0 });
});
