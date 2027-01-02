import { expect, it } from "vitest";

import { liveCue } from "#/features/studio/scene/liveCue";
import { visual } from "#/features/visualization/project";
import { transition } from "#/features/visualization/transition";

import { assignment, checkpoints, position } from "../checkpoints";
import { interval } from "../interval";
import type { Observation } from "../protocol";
import { inspected, timeline } from "../timeline";

function snapshot(
  fields: Record<string, unknown>,
  line = 2,
  frame = 1,
): Observation {
  return {
    frame,
    line,
    scope: "search",
    kind: "line",
    phase: "after",
    value: JSON.stringify({ $id: 10, kind: "object", fields, more: false }),
    bindings: Object.fromEntries(
      Object.keys(fields).map((name) => [name, frame + ":" + name]),
    ),
  };
}
function enter(fields: Record<string, unknown>, frame = 1): Observation {
  return {
    ...snapshot(fields, 1, frame),
    kind: "call",
    phase: "enter",
    parent: frame > 1 ? frame - 1 : undefined,
  };
}
function array(...items: number[]) {
  return { kind: "array", $id: 1, more: false, fields: { ...items } };
}

it("retains each raw cursor, ordered ranges and the individual writes of a failed exchange", () => {
  const values = { renamed: array(38, 31, 31) };
  const read = snapshot(values);
  const changed = snapshot({ renamed: array(31, 31, 31) }, 5);
  const trace = timeline([
    enter(values),
    read,
    read,
    changed,
    {
      ...changed,
      kind: "exception",
      phase: "throw",
      locals: changed.value,
      value: "failed",
    },
  ]);
  expect(Array.from(trace.checkpoints.ends)).toEqual([0, 3, 4]);
  expect(assignment(trace.steps[3]!)).toEqual({
    name: "renamed[0]",
    from: "38",
    to: "31",
  });
  expect(assignment(trace.steps[4]!)).toBeUndefined();
  expect(
    inspected(trace, { index: 0, from: 3, direction: "back" }).backward,
  ).toBe(true);
  for (const [index, step] of trace.steps.entries()) {
    const raw = position(trace.checkpoints, index, true);
    const grouped = position(trace.checkpoints, raw.current, false);
    expect(raw.target(raw.current)).toBe(index);
    expect(grouped.start).toBeLessThanOrEqual(index);
    expect(grouped.end).toBeGreaterThanOrEqual(index);
    expect(grouped.target(grouped.current)).toBe(grouped.end);
    expect(trace.steps[raw.current]).toBe(step);
  }
  expect(position(trace.checkpoints, 2, false)).toMatchObject({
    previous: 0,
    next: 3,
    start: 1,
    end: 3,
  });
  expect(position(trace.checkpoints, 3, false).next).toBe(4);
  expect(position(trace.checkpoints, 2, true)).toMatchObject({
    previous: 1,
    next: 3,
  });
  expect(position(checkpoints([]), 0, false)).toMatchObject({
    count: 0,
    previous: undefined,
    next: undefined,
  });
});

it("keeps pinned stack changes, equal values and independent scopes separate", () => {
  const start = { pending: array(4) };
  const next = { pending: array(4, 4) };
  const trace = timeline([
    enter(start),
    snapshot(start),
    snapshot(next),
    snapshot(next),
    snapshot(start),
    enter({ pending: array() }, 2),
    snapshot({ pending: array() }, 2, 2),
    { ...snapshot({}, 3, 2), phase: "return", kind: "return", value: "0" },
  ]);
  expect(Array.from(trace.checkpoints.ends)).toEqual([0, 2, 4, 5, 6, 7]);
  expect(trace.writes.get("1:pending")).toEqual([0, 2, 4]);
  expect(assignment(trace.steps[2]!)).toBeUndefined();
});

it("retains standalone reads, stops, output, gaps and incomplete history without combining them", () => {
  const read = snapshot({});
  const trace = timeline([
    enter({}),
    read,
    read,
    read,
    read,
    { ...read, kind: "output", phase: undefined },
    read,
    { ...read, kind: "gap" },
    read,
    read,
  ]);
  expect(Array.from(trace.checkpoints.ends)).toEqual([0, 4, 5, 6, 7, 8, 9]);
  expect(Array.from(checkpoints(trace.steps, new Set([2])).ends)).toEqual([
    0, 1, 2, 4, 5, 6, 7, 8, 9,
  ]);
  const cut = snapshot({ value: { $cut: true } });
  expect(
    Array.from(timeline([enter({}), read, cut, read]).checkpoints.ends),
  ).toEqual([0, 1, 2, 3]);
  const dense = timeline([enter({}), ...Array<Observation>(256).fill(read)]);
  expect(dense.steps.length).toBe(256);
  expect(
    dense.checkpoints.ends.buffer.byteLength +
      dense.checkpoints.group.byteLength,
  ).toBe(1024);
});

const bounds = { start: 14, finish: 15 };
const code = [
  "while (start < finish && attempts < 4) {",
  "  const middle = (start + finish) >> 1",
];
const body = snapshot({ ...bounds, middle: 14 });
const before = enter(bounds);
const detect = (events: Observation[], source = code) =>
  interval(timeline(events).steps, source);
it.each([
  code.join("\n"),
  "while start < finish and attempts < 4:\n    middle = (start + finish) // 2",
])(
  "reports a bounded observation even for intentional waiting at %s",
  (source) => {
    const result = detect(
      [before, body, snapshot({ ...bounds, attempts: 1 }, 3), body, body],
      source.split("\n"),
    );
    expect(result).toMatchObject({
      visits: [1, 3, 4],
      line: 2,
      low: "start",
      high: "finish",
      left: 14,
      right: 15,
    });
  },
);

it("requires consecutive visits, proven names, known scalars and an uninterrupted invocation", () => {
  const repeated = [before, body, body, body];
  for (const interruption of [
    snapshot({ start: 15, finish: 15 }, 3),
    snapshot({ start: 14, finish: 16 }, 3),
    snapshot({ start: 14, finish: { $cut: true } }),
    snapshot({ start: array(14), finish: array(15) }),
    { ...body, bindings: undefined },
    { ...body, bindings: { start: "other", finish: "1:finish" } },
    { ...body, kind: "gap" as const },
    { ...body, phase: "return" as const, kind: "return" as const },
    enter(bounds, 2),
    snapshot({ ...bounds, items: array(14, 14) }, 3),
  ])
    expect(detect([before, body, interruption, body, body])).toBeUndefined();
  expect(
    detect([...repeated, { ...body, kind: "exception", phase: "throw" }]),
  ).toBeUndefined();
  expect(detect([before, body, body])).toBeUndefined();
  expect(detect(repeated, ["if (start < finish) {", code[1]!])).toBeUndefined();
  expect(
    detect(repeated, ["while (values[start] < values[finish]) {", code[1]!]),
  ).toBeUndefined();
});

it("does not collapse explicit color cues that carry no invocation while retaining repeated attributed reads", () => {
  const read = snapshot({});
  const cue: Observation = {
    kind: "highlight",
    scope: "setColor",
    line: 0,
    value: "{}",
  };
  const highlight: Observation = { ...read, kind: "highlight", scope: "index" };
  const trace = timeline([
    enter({}),
    cue,
    read,
    highlight,
    highlight,
    read,
    snapshot({ next: 1 }),
  ]);
  expect(Array.from(trace.checkpoints.ends)).toEqual([0, 1, 6]);
  expect(position(trace.checkpoints, 3, true).next).toBe(4);
});

it("restores every source, caller and pinned value when rebuilding a serialized recording", () => {
  const fields = { values: array(8, 3) };
  const events = [
    enter(fields),
    snapshot(fields),
    snapshot({ ...fields, values: array(3, 3) }, 3),
    enter({ node: 2 }, 2),
    snapshot({ node: 1 }, 4, 2),
  ];
  const original = timeline(events);
  const restored = timeline(JSON.parse(JSON.stringify(events)));
  const pin = { frame: 1, id: "1:values", name: "values" };
  for (const index of original.steps.keys()) {
    const cursor = { index, direction: "seek" as const };
    expect(inspected(restored, cursor, pin)).toEqual(
      inspected(original, cursor, pin),
    );
    expect(position(restored.checkpoints, index, false).current).toBe(
      position(original.checkpoints, index, false).current,
    );
  }
});

it("reconstructs the same visible operation and cue after a write, caller return and missing history", () => {
  const original = { values: array(8, 3) };
  const changed = { values: array(3, 8) };
  const events: Observation[] = [
    enter(original),
    snapshot(original),
    snapshot(changed, 3),
    enter({ node: 2 }, 2),
    { ...snapshot({}, 4, 2), kind: "return", phase: "return", value: "2" },
    snapshot(changed, 5),
    { kind: "gap", scope: "", line: 0, value: "null" },
  ];
  const sequential = timeline(events);
  const restored = timeline(JSON.parse(JSON.stringify(events)));
  const pin = { frame: 1, id: "1:values", name: "values" };
  function at(
    trace: ReturnType<typeof timeline>,
    index: number,
    from: number,
    direction: "seek" | "forward",
  ) {
    const state = inspected(trace, { index, from, direction }, pin);
    const snapshot = visual(state.selected?.value);
    const delta = transition(visual(state.previous), snapshot, index);
    return {
      line: state.lines,
      invocation: state.viewed?.id,
      value: state.pinned?.text,
      partial: state.step?.partial,
      snapshot,
      cue: snapshot && delta ? liveCue(snapshot, delta.active) : null,
    };
  }
  let previous = 0;
  for (const index of restored.checkpoints.ends.slice(1)) {
    const grouped = at(restored, index, previous, "seek");
    expect(grouped).toEqual(at(sequential, index, index - 1, "forward"));
    const raw = position(restored.checkpoints, index, true);
    const before = position(restored.checkpoints, raw.previous!, true);
    expect(before.next).toBe(index);
    expect(position(restored.checkpoints, before.next!, false).end).toBe(index);
    previous = index;
  }
  expect(at(restored, 2, 0, "seek").cue).not.toBeNull();
  expect(at(restored, 4, 3, "seek").invocation).toBe(2);
  expect(at(restored, 5, 4, "seek").invocation).toBe(1);
  expect(at(restored, 6, 5, "seek")).toMatchObject({
    partial: true,
    snapshot: null,
    cue: null,
    value: undefined,
  });
});
