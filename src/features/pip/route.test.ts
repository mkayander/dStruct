import { describe, expect, it } from "vitest";

import { boards, check, decode, moves } from "./route";

const first = boards[0]!;
const short = [0, 1, 2, 7, 12, 17, 22, 23, 24];
describe("Pip route contracts", () => {
  it("accepts either shortest path, retaining a longer first rescue", () => {
    for (const route of [short, [0, 5, 10, 11, 12, 17, 22, 23, 24]])
      expect(check(first, route)).toMatchObject({
        valid: true,
        optimal: true,
        best: 8,
      });
    expect(
      check(first, [0, 1, 2, 3, 4, 9, 8, 13, 12, 17, 22, 23, 24]),
    ).toMatchObject({ valid: true, optimal: false });
    expect(check(first, [...short, 23, 24])).toMatchObject({
      valid: true,
      optimal: false,
    });
    expect(check(first, [...short, 23]).valid).toBe(false);
  });
  it("stops at the first wall or wrapped row", () => {
    expect(check(first, [0, 1, 6, 24])).toMatchObject({
      path: [0, 1],
      bad: 6,
      valid: false,
    });
    expect(check(first, [0, 1, 2, 3, 4, 5])).toMatchObject({
      bad: 5,
      valid: false,
    });
    for (const bad of [
      false,
      null,
      {},
      [0, true],
      [0, "1"],
      [0, -1],
      [0, 1.5],
      [1],
      [0, 25],
      Array(61).fill(0),
    ])
      expect(check(first, bad).valid).toBe(false);
  });
  it("supports changed and unreachable inputs", () => {
    expect(check(boards[1]!, short).valid).toBe(false);
    expect(check(boards[1]!, [0, 5, 10, 15, 16, 17, 18, 19, 24]).optimal).toBe(
      true,
    );
    expect(check(boards[2]!, []).valid).toBe(true);
    expect(check(first, []).valid).toBe(false);
    expect(check([[0]], [0]).optimal).toBe(true);
    expect(check([[1]], []).valid).toBe(true);
    expect(check([[0, 1]], []).valid).toBe(true);
    expect(
      check(
        [
          [0, 0, 1],
          [1, 0, 0],
        ],
        [0, 1, 4, 5],
      ).optimal,
    ).toBe(true);
  });
  it("checks BFS distance against exhaustive walks on all 2 by 3 grids", () => {
    for (let mask = 0; mask < 64; mask++) {
      const grid = Array.from({ length: 6 }, (_, id) => (mask >> id) & 1);
      const edges = [
        [1, 3],
        [0, 2, 4],
        [1, 5],
        [0, 4],
        [1, 3, 5],
        [2, 4],
      ];
      function walk(id: number, seen: number[]): number {
        if (grid[id] || seen.includes(id)) return Infinity;
        if (id === 5) return seen.length;
        return Math.min(...edges[id]!.map((next) => walk(next, [...seen, id])));
      }
      const shortest = walk(0, []);
      expect(check([grid.slice(0, 3), grid.slice(3)], []).best).toBe(
        isFinite(shortest) ? shortest : -1,
      );
    }
  });
  it("unpacks complete indexed runner results only", () => {
    const value = {
      $id: 1,
      kind: "array",
      more: false,
      fields: { 0: 0, 1: 1 },
    };
    expect(decode(JSON.stringify(value))).toEqual([0, 1]);
    for (const patch of [{ more: true }, { kind: "set" }, { fields: { 1: 1 } }])
      expect(decode(JSON.stringify({ ...value, ...patch }))).toBeNull();
  });
});

it("maps bounded movement instructions to exact steps, including the first bad move", () => {
  const { route, lines } = moves("right(2)\ndown(4)\nright(2)");
  expect(route).toEqual(short);
  expect(lines).toEqual([0, 1, 1, 2, 2, 2, 2, 3, 3]);
  expect(check(first, moves("right()\ndown()").route).bad).toBe(6);
  for (const text of [
    "up(0)",
    "left(60)",
    "right(-2)",
    "right();down()",
    "other()",
  ])
    expect(() => moves(text)).toThrow();
});
