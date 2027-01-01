import { expect, test } from "vitest";

import type { Observation } from "../protocol";
import { replay } from "../replay";

const list = (value: number, more = false) => ({
  $id: 2,
  kind: "array",
  fields: { 0: value },
  more,
});
function observation(
  fields: Record<string, unknown>,
  extra: Partial<Observation> = {},
): Observation {
  return {
    line: 2,
    kind: "line",
    phase: "after",
    scope: "f",
    frame: 1,
    value: JSON.stringify({ $id: 0, kind: "object", fields, more: false }),
    ...extra,
  };
}
const first = observation(
  { left: list(1), alias: { $ref: 2 } },
  { line: 1, kind: "call", phase: "enter" },
);

test("one mutation updates every alias while preserving the original cursor", () => {
  const child = { parent: 1, frame: 2, callLine: 4 };
  const events = [
    first,
    observation({ param: list(1) }, { ...child, phase: "enter", kind: "call" }),
    observation({ param: list(7) }, child),
    observation({}, { ...child, phase: "return", kind: "return", value: "7" }),
    observation({ left: list(7), alias: { $ref: 2 } }),
  ];
  const steps = replay(events);
  expect(steps[0]?.frames[0]?.locals[0]?.value).toBe(
    steps[0]?.frames[0]?.locals[1]?.value,
  );
  expect(steps[0]?.frames[0]?.locals[0]?.text).toBe("[1]");
  expect(steps[1]?.frames[0]?.line).toBe(4);
  expect(steps[2]?.frames[0]?.locals.map((local) => local.text)).toEqual([
    "[7]",
    "[7]",
  ]);
  expect(
    steps
      .flatMap((step) => step.changes)
      .filter((change) => change.kind === "mutate"),
  ).toMatchObject([
    {
      id: "2:param",
      aliases: ["1:left", "1:alias"],
      before: { text: "[1]" },
      after: { text: "[7]" },
    },
  ]);
  expect(steps[3]?.frames).toHaveLength(2);
  expect(steps[4]?.frames).toHaveLength(1);
  expect(steps[4]?.changes).toHaveLength(0);
});

test("cutoffs, missing references, gaps and interrupted snapshots never infer a complete edit", () => {
  const steps = replay([
    first,
    observation({ left: list(1, true) }),
    observation({ left: { $ref: 999 } }),
    observation({}, { value: '{"$cut":true}' }),
    observation({ left: list(4) }),
    { kind: "gap", scope: "", line: 0, value: "" },
    observation({ left: list(5) }),
  ]);
  expect(steps.slice(1).every((step) => step.partial)).toBe(true);
  expect(
    steps
      .slice(1)
      .flatMap((step) => step.changes)
      .every((change) => change.kind === "unavailable"),
  ).toBe(true);
  expect(steps[4]?.changes[0]?.before).toBeUndefined();
  expect(steps.at(-1)?.frames).toEqual([]);
});

test("indexed seek and sequential replay agree across 256 positions, including cycles", () => {
  const events = [
    first,
    ...Array.from({ length: 255 }, (_, index) =>
      observation({
        left: list(index),
        cycle: {
          $id: 4,
          kind: "object",
          more: false,
          fields: { self: { $ref: 4 } },
        },
      }),
    ),
  ];
  const steps = replay(events);
  expect(steps.at(-1)?.partial).toBe(false);
  for (const cursor of [0, 229, 51, 255, 124, 3]) {
    expect(steps[cursor]).toEqual(replay(events.slice(0, cursor + 1)).at(-1));
    expect(steps[cursor]?.frames[0]?.locals[0]?.text).toBe(
      "[" + (cursor === 0 ? 1 : cursor - 1) + "]",
    );
  }
});

test("an unresolved nested link makes both sides of the missing observation unavailable", () => {
  const box = (next: unknown) => ({
    $id: 11,
    kind: "object",
    fields: { next },
    more: false,
  });
  const steps = replay([
    observation({ box: box(list(1)) }, { phase: "enter", kind: "call" }),
    observation({ box: box({ $ref: 99 }) }),
    observation({ box: box(list(2)) }),
    observation({ box: box(list(3)) }),
  ]);
  expect(steps[1]?.partial).toBe(true);
  expect(steps.map((step) => step.changes[0]?.kind)).toEqual([
    "create",
    "unavailable",
    "unavailable",
    "mutate",
  ]);
});
