import { expect, test } from "vitest";

import { optimum } from "./levels";
import { gridReads, variation } from "./solver";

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
