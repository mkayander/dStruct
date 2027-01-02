import { expect, test } from "vitest";

import { optimum } from "./levels";
import { gridReads, secondFailure, variation } from "./solver";

test("no displayed answer alone earns the second case", () => {
  for (const route of [
    [0, 1, 2, 7, 12, 17, 22, 23, 24],
    [0, 5, 10, 11, 12, 17, 22, 23, 24],
  ]) {
    for (const level of [0, 1, 2]) {
      const other = variation(level, route);
      expect(other.accepts(route)).toBe(false);
      expect(
        other.accepts(
          route[1] === 1
            ? [0, 5, 10, 15, 20, 21, 22, 23, 24]
            : [0, 1, 2, 3, 4, 9, 14, 19, 24],
        ),
      ).toBe(true);
    }
  }
  expect(variation(3, []).accepts([])).toBe(false);
  for (const level of [4, 5, 6, 7])
    expect(variation(level, []).accepts(optimum(level))).toBe(false);
});
test("reads preserve order and repeats without inventing steps", () => {
  const event = {
    scope: "pip",
    kind: "highlight" as const,
    line: 4,
    value: "[1,2]",
  };
  expect(
    gridReads([
      event,
      { ...event, value: "bad" },
      { ...event, scope: "other" },
      { ...event, value: "[2,5]" },
      event,
    ]),
  ).toEqual([
    { id: 7, line: 4 },
    { id: 7, line: 4 },
  ]);
});

const fixed = [0, 1, 2, 7, 12, 17, 22, 23, 24];
test.each([
  { answer: fixed, path: [0], bad: 1, caption: "0 → 1 hits a wall." },
  {
    answer: [0, 5, 6, 1, 2],
    path: [0, 5, 6],
    bad: 1,
    caption: "6 → 1 hits a wall.",
  },
  {
    answer: [0, 5, 20],
    path: [0, 5],
    bad: 20,
    caption: "5 → 20 is not adjacent.",
  },
  { answer: [0, 5], path: [0, 5], caption: "Stopped at 5. Finish at 24." },
  {
    answer: [0, 25],
    path: [0],
    caption: "Stopped at 0. Invalid cell at index 1.",
  },
  { answer: [], path: [], caption: "No route returned. An escape exists." },
  { answer: 42, path: [], caption: "Return a list of up to 60 cell IDs." },
  {
    answer: Array(61).fill(0),
    path: [],
    caption: "Return a list of up to 60 cell IDs.",
  },
])(
  "Escape retains only the checked second route for $caption",
  async ({ answer, path, bad, caption }) => {
    const failure = await secondFailure(0, fixed, async (args, record) => {
      expect(record).toBe(false);
      expect(args).toEqual(variation(0, fixed).args);
      return answer;
    });
    expect(variation(0, fixed).accepts(answer)).toBe(false);
    expect(failure?.maze?.grid).toBe(failure?.args[0]);
    expect(failure?.maze?.caption).toBe(caption);
    expect(failure?.maze?.report).toMatchObject({ valid: false, path, bad });
  },
);

test("Escape keeps a second-run exception separate from an invalid move", async () => {
  const failure = await secondFailure(0, fixed, async () => {
    throw Error("index out of range");
  });
  expect(failure?.maze?.caption).toBe("index out of range");
  expect(failure?.maze?.report).toBeUndefined();
});

test("Escape awards the second check even when a valid path takes a detour", async () => {
  const answer = [0, 5, 0, 5, 10, 15, 20, 21, 22, 23, 24];
  expect(variation(0, fixed).accepts(answer)).toBe(true);
  expect(await secondFailure(0, fixed, async () => answer)).toBeUndefined();
});
