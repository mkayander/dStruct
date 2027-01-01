import { describe, expect, it } from "vitest";

import {
  argsFor,
  challenge,
  optimum,
  referenceRoute,
  schedule,
  terrain,
  witness,
} from "./levels";
import { variation } from "./solver";

// Reconnect dry neighbors in reverse order. The first instant the virtual
// banks join is the last safe day, independently of the forward BFS.
function lastConnected(rows: number, columns: number, order: number[]) {
  const north = rows * columns,
    south = north + 1;
  const parent = Array.from({ length: south + 1 }, (_, index) => index);
  const dry = new Set<number>();
  function root(cell: number) {
    while (parent[cell] !== cell) cell = parent[cell]!;
    return cell;
  }
  function join(cell: number, other: number) {
    parent[root(cell)] = root(other);
  }
  for (let day = order.length - 1; day >= 0; day--) {
    const cell = order[day]!;
    dry.add(cell);
    const column = cell % columns;
    if (cell < columns) join(cell, north);
    if (cell >= north - columns) join(cell, south);
    if (column > 0 && dry.has(cell - 1)) join(cell, cell - 1);
    if (column + 1 < columns && dry.has(cell + 1)) join(cell, cell + 1);
    if (dry.has(cell - columns)) join(cell, cell - columns);
    if (dry.has(cell + columns)) join(cell, cell + columns);
    if (root(north) === root(south)) return day;
  }
  throw Error("The dry board must connect both banks");
}

function allOrders(cells: number[]): number[][] {
  if (!cells.length) return [[]];
  return cells.flatMap((cell) =>
    allOrders(cells.filter((other) => other !== cell)).map((rest) => [
      cell,
      ...rest,
    ]),
  );
}

function boundary(rows: number, columns: number, order: number[]) {
  const last = lastConnected(rows, columns, order);
  const grid = Array.from({ length: rows }, () =>
    Array<number>(columns).fill(0),
  );
  for (let day = 0; day <= order.length; day++) {
    const route = referenceRoute(7, grid);
    expect(route.length > 0).toBe(day <= last);
    if (day === last) {
      expect(route[0]).toBeLessThan(columns);
      expect(route.at(-1)).toBeGreaterThanOrEqual((rows - 1) * columns);
      route.forEach((cell, index) => {
        const row = Math.floor(cell / columns);
        expect(grid[row]![cell % columns]).toBe(0);
        if (!index) return;
        const previous = route[index - 1]!;
        expect(
          Math.abs(row - Math.floor(previous / columns)) +
            Math.abs((cell % columns) - (previous % columns)),
        ).toBe(1);
      });
    }
    const flooded = order[day];
    if (flooded !== undefined)
      grid[Math.floor(flooded / columns)]![flooded % columns] = 1;
  }
  return last;
}

describe("Last safe crossing", () => {
  it("uses the complete one-based schedule and loses the bridge at row 4, column 3", () => {
    const order = [
      6, 14, 15, 16, 18, 20, 21, 17, 0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13,
      19, 22, 23, 24,
    ];
    expect(schedule).toEqual(order);
    expect(argsFor(7)).toEqual([
      5,
      5,
      order.map((cell) => [Math.floor(cell / 5) + 1, (cell % 5) + 1]),
    ]);
    expect(boundary(5, 5, order)).toBe(7);
    expect(optimum(7)).toBe(7);
    expect(witness(7, 7)).toEqual([2, 7, 12, 17, 22]);
    expect(witness(7, 8)).toEqual([]);
    // Once 17 floods, 19 is the only dry tile on its row. Above it, 14 is wet.
    expect(terrain(7, 8)[3]).toEqual([1, 1, 1, 1, 0]);
    expect(terrain(7, 8)[2]![4]).toBe(1);
  });

  it("preserves both fixtures if a solver edits the supplied coordinates", () => {
    const primary = argsFor(7);
    const alternate = variation(7, []);
    const cells = [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ];
    expect(alternate.args).toEqual([2, 2, cells]);
    expect(boundary(2, 2, [0, 1, 2, 3])).toBe(1);
    expect(
      referenceRoute(7, [
        [1, 0],
        [0, 0],
      ]),
    ).toEqual([1, 3]);
    expect(alternate.accepts(1)).toBe(true);
    expect(alternate.accepts(7)).toBe(false);
    for (const input of [primary, alternate.args]) {
      const pairs = input[2];
      if (!Array.isArray(pairs) || !Array.isArray(pairs[0]))
        throw Error("Missing flood cells");
      pairs[0][0] = 99;
      pairs.reverse();
    }
    expect(argsFor(7)[2]).toContainEqual([2, 2]);
    expect(argsFor(7)[2]).not.toEqual(primary[2]);
    expect(variation(7, []).args).toEqual([2, 2, cells]);
    expect(challenge(7, 7).valid).toBe(true);
  });

  it("matches independent reverse connectivity on every 2 by 2 order, including both blocked banks and diagonals", () => {
    const orders = allOrders([0, 1, 2, 3]);
    expect(orders).toHaveLength(24);
    for (const order of orders) boundary(2, 2, order);
    for (const blocked of [
      [
        [1, 1],
        [0, 0],
      ],
      [
        [0, 0],
        [1, 1],
      ],
      [
        [0, 1],
        [1, 0],
      ],
      [
        [1, 0],
        [0, 1],
      ],
    ])
      expect(referenceRoute(7, blocked)).toEqual([]);
  });

  it("uses the actual row stride on wide and tall changed boards", () => {
    expect(boundary(2, 3, [0, 4, 1, 2, 3, 5])).toBe(3);
    expect(boundary(3, 2, [0, 2, 4, 3, 1, 5])).toBe(3);
    expect(
      referenceRoute(7, [
        [1, 0, 0],
        [1, 1, 0],
      ]),
    ).toEqual([2, 5]);
    expect(
      referenceRoute(7, [
        [1, 1, 0],
        [0, 1, 1],
      ]),
    ).toEqual([]);
  });

  it("requires a bounded integer, never a path, boolean or truncated value", () => {
    const other = variation(7, []);
    for (const answer of [
      undefined,
      null,
      false,
      true,
      "7",
      "1",
      [7],
      [1],
      { more: true },
      NaN,
      Infinity,
      -1,
      26,
      7.5,
      1.5,
    ]) {
      expect(challenge(7, answer)).toMatchObject({ valid: false, path: [] });
      expect(other.accepts(answer)).toBe(false);
    }
    expect(challenge(7, -1).message).toContain("0 to 25");
    expect(challenge(7, 26).message).toContain("0 to 25");
    expect(challenge(7, 6).message).toContain("later");
    expect(challenge(7, 8).message).toContain("earlier");
  });
});
