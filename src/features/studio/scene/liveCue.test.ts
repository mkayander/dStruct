import { expect, it } from "vitest";

import type { Snapshot } from "../liveSnapshot";
import { liveCue } from "./liveCue";

function data(values: number[]): Snapshot {
  return {
    kind: "array",
    width: 16,
    height: 9,
    edges: [],
    marks: values.map((value, index) => ({
      id: String(index),
      value: String(value),
      x: index,
      y: 0,
      z: 0,
      size: 1,
      level: 0,
    })),
  };
}
it.each([
  [20, 30, 40],
  [-50, -40, -30],
  [-1e308, 0, 1e308],
])("maps the actual range beginning at %s to pitch", (low, mid, high) => {
  const snapshot = data([mid, high, low, mid]);
  expect(liveCue(snapshot, "0")?.v).toBeCloseTo(0.5);
  expect(liveCue(snapshot, "1")?.v).toBe(1);
  expect(liveCue(snapshot, "2")?.v).toBe(0);
  expect(liveCue(snapshot, "3")?.v).toBe(liveCue(snapshot, "0")?.v);
});
it("handles constant values and missing marks", () => {
  expect(liveCue(data([7, 7]), "1")?.v).toBe(0.5);
  expect(liveCue(data([7]), "other")).toBeNull();
});
