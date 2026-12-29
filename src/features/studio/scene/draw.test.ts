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

function floorAt(
  index: number,
  inspection?: { frame: number[][]; caller?: number },
) {
  const trace = makeTrace(0, 43);
  const strokes: { from: Vector3; to: Vector3; opacity: number }[] = [];
  const renderer = {
    begin() {},
    render() {},
    light() {},
    blocks: { put() {} },
    water: { put() {} },
    line(
      from: Vector3,
      to: Vector3,
      _color: number[],
      opacity: number,
      floor: boolean,
    ) {
      if (floor) strokes.push({ from, to, opacity });
    },
  };
  const idx = index < 0 ? trace.steps.length - 1 : index;
  paint(
    renderer,
    trace,
    { idx, item: trace.steps[idx], f: 0 },
    {
      clock: 0,
      mode: 0,
      w: 390,
      h: 440,
      portrait: true,
      turn: 0,
      lift: 0,
      panel: 0,
      top: 0,
      bottom: 0,
      zoom: 1,
      inspection,
    },
  );
  return strokes;
}

it("draws the recorded quicksort stack and clears the floor on return", () => {
  const frame = makeTrace(0, 43).steps[33]!.updates!.at(-1)!.frame;
  expect(frame.length).toBeGreaterThan(1);
  // One segment per inclusive slot and two short end caps per call.
  expect(floorAt(33)).toHaveLength(
    frame.reduce((sum, [low, high]) => sum + Number(high) - Number(low) + 3, 0),
  );
  expect(floorAt(-1)).toHaveLength(0);
});

it("nests inspected ranges on the floor, retaining a full slot for a singleton", () => {
  const frame = [
    [0, 59],
    [12, 24],
    [17, 17],
  ];
  const normal = floorAt(33, { frame });
  const selected = floorAt(33, { frame, caller: 1 });
  expect(normal).toHaveLength(62 + 15 + 3);
  const radius = (point: Vector3) => Math.hypot(point.x / 6.7, point.z / 4.35);
  const angle = (point: Vector3) => Math.atan2(point.x / 6.7, -point.z / 4.35);
  const root = normal[1]!,
    parent = normal[63]!,
    active = normal[78]!;
  expect(radius(root.from)).toBeGreaterThan(radius(parent.from));
  expect(radius(parent.from)).toBeGreaterThan(radius(active.from));
  expect(active.from.y).toBeCloseTo(0.015);
  expect(angle(active.from)).toBeCloseTo(-2.234 + (4.468 * 16.5) / 59);
  expect(angle(active.to)).toBeCloseTo(-2.234 + (4.468 * 17.5) / 59);
  expect(active.opacity).toBeGreaterThan(parent.opacity);
  expect(selected[63]!.opacity).toBeGreaterThan(parent.opacity);
  expect(selected[1]).toEqual(root);
  expect(selected[78]).toEqual(active);
});
