import { expect, it } from "vitest";

import type { Observation } from "../protocol";
import { atWrite, inspected, timeline } from "../timeline";

function observation(
  frame: number,
  phase: Observation["phase"],
  fields: Record<string, unknown>,
  line = frame,
): Observation {
  return {
    kind:
      phase === "enter"
        ? "call"
        : phase === "return"
          ? "return"
          : phase === "unwind"
            ? "exception"
            : "line",
    frame,
    phase,
    scope: "visit",
    line,
    parent: frame === 1 ? undefined : frame - 1,
    callLine: 18,
    value: JSON.stringify({
      $id: 1000 + frame,
      kind: "object",
      fields,
      more: false,
    }),
  };
}
const cursor = (index: number) => ({ index, direction: "seek" as const });

it("ranks writes and seeks just this invocation of a shadowed name", () => {
  const trace = timeline([
    observation(1, "enter", { a: 0, b: false, c: 10, count: 1 }),
    observation(1, "after", { a: 0, b: false, c: 10, count: 2 }),
    observation(2, "enter", { count: 2 }),
    observation(2, "after", { count: 3 }),
    observation(2, "return", {}),
    observation(1, "after", { a: 0, b: false, c: 10, count: 4 }),
    observation(1, "return", {}),
  ]);
  expect(trace.start).toBe(1);
  expect(trace.over[1]).toBe(5);
  expect(trace.out[3]).toBe(5);
  expect(trace.over[2]).toBe(3);
  const current = inspected(trace, cursor(1));
  expect(current.locals[0]).toMatchObject({ name: "count", text: "2" });
  expect(current.locals.map((local) => local.text)).toContain("false");
  const pin = { frame: 1, id: current.locals[0]!.id, name: "count" };
  expect(inspected(trace, cursor(3), pin).selected?.text).toBe("2");
  expect(inspected(trace, cursor(3), undefined, 1).lines).toBe(18);
  expect(atWrite(trace.writes.get(pin.id), 1)).toEqual({
    previous: 0,
    last: 1,
    next: 5,
  });
  const child = inspected(trace, cursor(3)).selected!;
  expect(child.text).toBe("3");
  const watch = { frame: 2, id: child.id, name: child.name };
  expect(inspected(trace, cursor(5), watch).selected).toBeUndefined();
  expect(inspected(trace, cursor(4), watch).selected?.text).toBe("3");
  expect(
    inspected(trace, { index: 3, from: 4, direction: "back" }).viewed?.id,
  ).toBe(2);
});

it("rewinds a collection from the committed cursor while retaining its lexical binding", () => {
  const value = (...items: string[]) => ({
    $id: 2,
    kind: "array",
    fields: { ...items },
    more: false,
  });
  const trace = timeline([
    observation(1, "enter", { pending: value("a", "b") }),
    observation(1, "after", { pending: value("a") }, 5),
    observation(1, "after", { pending: value() }, 5),
  ]);
  const view = inspected(trace, { index: 1, direction: "back", from: 2 });
  expect(view.previous).toEqual(value());
  expect(view.selected?.text).toBe("[a]");
  expect(view.changes[0]?.before?.text).toBe("[a]");
  expect(view.backward).toBe(true);
  expect(inspected(trace, cursor(2)).selected?.text).toBe("[]");
});

it("steps across unwinds, never across missing observations and supports 100 active calls", () => {
  const nested = Array.from({ length: 100 }, (_, index) =>
    observation(index + 1, "enter", { value: 0 }),
  );
  const exits = nested.map((_, index) =>
    observation(100 - index, "unwind", {}),
  );
  const trace = timeline([...nested, ...exits]);
  expect(trace.steps[99]?.frames).toHaveLength(100);
  expect(trace.out[99]).toBe(101);
  expect(trace.over[0]).toBe(199);
  const partial = timeline([
    ...nested,
    { kind: "gap", scope: "", line: 0, value: "" },
    ...exits,
  ]);
  expect(partial.out[99]).toBeUndefined();
  expect(partial.over[0]).toBeUndefined();
  expect(inspected(partial, cursor(100)).locals).toEqual([]);
});

it("opens the compatibility lab at the first inspectable binding after an empty module", () => {
  const trace = timeline([
    observation(1, "enter", {}),
    observation(1, "after", {}),
    observation(2, "enter", { items: 3 }),
    observation(2, "after", { items: 4 }),
  ]);
  expect(trace.firstBinding).toBe(2);
  expect(trace.start).toBe(3);
  expect(trace.steps[0]?.frames).toHaveLength(1);
});

it("stops at the next observed caller, never inside its sibling invocation", () => {
  const prefix = [
    observation(1, "enter", { total: 0 }),
    observation(2, "enter", { count: 1 }),
    observation(2, "return", {}),
    { ...observation(3, "enter", { count: 1 }), parent: 1 },
  ];
  const tail = [
    { ...observation(3, "return", {}), parent: 1 },
    observation(1, "after", { total: 2 }),
  ];
  const trace = timeline([...prefix, ...tail]);
  expect(trace.out[1]).toBe(5);
  expect(trace.over[0]).toBe(5);
  expect(trace.out[3]).toBe(5);
  expect(trace.over[2]).toBe(5);
  expect(timeline(prefix).out[1]).toBeUndefined();
  const gap: Observation = { kind: "gap", scope: "", line: 0, value: "" };
  expect(timeline([...prefix, gap, ...tail]).out[1]).toBeUndefined();
});

it("a pin stays unavailable through lexical shadowing and resumes only in its original binding", () => {
  const outer = { count: "1:outer" };
  const inner = { count: "1:inner" };
  const trace = timeline([
    { ...observation(1, "enter", { count: 1 }), bindings: outer },
    { ...observation(1, "after", { count: 10 }), bindings: inner },
    { ...observation(1, "after", { count: 11 }), bindings: inner },
    { ...observation(1, "after", { count: 1 }), bindings: outer },
    { ...observation(1, "after", { count: 2 }), bindings: outer },
  ]);
  const pin = { frame: 1, id: outer.count, name: "count" };
  expect(inspected(trace, cursor(2), pin).selected).toBeUndefined();
  expect(inspected(trace, cursor(3), pin).selected?.text).toBe("1");
  expect(trace.writes.get(pin.id)).toEqual([0, 4]);
  expect(atWrite(trace.writes.get(pin.id), 2)).toEqual({
    previous: 0,
    last: 0,
    next: 4,
  });
});
