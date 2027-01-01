import { expect, test } from "vitest";

import { verifiedRun } from "./verified-run.mjs";

const complete = {
  match: true,
  done: 28,
  liveWorkers: 0,
  frames: 0,
  inspector: 15,
  scene: 29,
};
const mutation = { write: "observed" };
test("stack qualification requires a painted write and complete teardown", () => {
  expect(verifiedRun(complete, mutation, "selection")).toBe(true);
  for (const invalid of [
    { scene: undefined },
    { inspector: undefined },
    { match: false },
    { frames: 1 },
    { liveWorkers: 1 },
    { done: undefined },
  ]) {
    expect(verifiedRun({ ...complete, ...invalid }, mutation, "warm")).toBe(
      false,
    );
  }
  expect(
    verifiedRun(
      { ...complete, scene: undefined, inspector: undefined },
      mutation,
      "off",
    ),
  ).toBe(true);
});
test("Stop requires measured acknowledgement, frame removal and a verified retry", () => {
  const stopped = { ...complete, stopMs: 0, frameGoneMs: 1, recovered: true };
  expect(verifiedRun(stopped, { cancel: true }, "warm")).toBe(true);
  for (const invalid of [
    { recovered: false },
    { frameGoneMs: NaN },
    { stopMs: undefined },
  ]) {
    expect(
      verifiedRun({ ...stopped, ...invalid }, { cancel: true }, "warm"),
    ).toBe(false);
  }
});
