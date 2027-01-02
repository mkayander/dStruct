import { expect, test } from "vitest";

import { compareFailures, timing } from "./matrix-summary.mjs";

test("paired failures expose only their comparison", () => {
  const baseline = { failure: new Error("private input") };
  expect(
    compareFailures(baseline, { failure: new Error("private input") }),
  ).toBe("same");
  expect(
    compareFailures(baseline, { failure: new Error("different input") }),
  ).toBe("different");
  expect(
    compareFailures(baseline, { failure: new TypeError("private input") }),
  ).toBe("different");
  expect(compareFailures(baseline, { failure: null })).toBe("unknown");
  expect(compareFailures(baseline, { result: {} })).toBeNull();
});

test("missing timing differs from a measured zero", () => {
  const missing = [{ first: NaN }, { first: undefined }, { first: null }];
  expect(timing(missing, "first")).toEqual({ count: 0, p95: null });
  expect(timing([...missing, { first: 0 }], "first")).toEqual({
    count: 1,
    p95: 0,
  });
  const rows = Array.from({ length: 20 }, (_, index) => ({
    first: 20 - index,
  }));
  expect(timing([...rows, ...missing], "first")).toEqual({
    count: 20,
    p95: 19,
  });
});
