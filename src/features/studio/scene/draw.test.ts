import { Line3, Vector3 } from "three";
import { expect, it } from "vitest";

import { paint, pairHandoff } from "./draw";
import { makeTrace } from "./traces";

it("switches the highlighted pair only at zero opacity after a swap settles", () => {
  expect(pairHandoff(0)).toEqual({ incoming: false, opacity: 1, progress: 0 });
  expect(pairHandoff(0.7).opacity).toBeCloseTo(0.5);
  expect(pairHandoff(0.79999).progress).toBeCloseTo(1);
  expect(pairHandoff(0.79999).opacity).toBeCloseTo(0);
  expect(pairHandoff(0.8)).toEqual({ incoming: true, opacity: 0, progress: 0 });
  expect(pairHandoff(0.9).opacity).toBeCloseTo(0.5);
  expect(pairHandoff(1)).toEqual({ incoming: true, opacity: 1, progress: 0 });
});

it("keeps every moving tree pulse and halo on its own branch through a swap", () => {
  const trace = makeTrace(1, 43);
  const swap = trace.steps.findIndex((step) => !step.visit && !step.done);
  expect(swap).toBeGreaterThanOrEqual(0);
  for (const [clock, fraction, turn] of [
    [0, 0, 0],
    [0.9, 0.43, 0.7],
    [1.7, 0.9, -1.2],
    [2.5, 0.52, 1.3],
  ] as const) {
    const branch: Line3[] = [];
    const distances: number[] = [];
    const renderer = {
      begin() {},
      render() {},
      label() {},
      balls: { put() {} },
      line(from: Vector3, to: Vector3) {
        branch.push(new Line3(from.clone(), to.clone()));
      },
      light(left: number, up: number, depth: number, size: number) {
        if (size !== 0.22 && size !== 0.86) return;
        const center = new Vector3(left, up, depth);
        const nearest = new Vector3();
        distances.push(
          Math.min(
            ...branch.map((segment) =>
              segment
                .closestPointToPoint(center, true, nearest)
                .distanceTo(center),
            ),
          ),
        );
        if (size === 0.86) branch.length = 0;
      },
    };
    const item = trace.steps[swap]!;
    paint(
      renderer,
      trace,
      { idx: swap, item, f: fraction },
      {
        clock,
        mode: 1,
        w: 390,
        h: 440,
        portrait: true,
        turn,
        lift: 0.3,
        panel: 0,
        top: 0,
        bottom: 0,
        zoom: 1.9,
      },
    );
    expect(distances).toHaveLength((item.a!.length - 1) * 2);
    expect(Math.max(...distances)).toBeLessThan(0.00005);
  }
});
