import { expect, it } from "vitest";

import { findRoute, parseNetwork, searchNetwork } from "./routes";

it("holds adjacency order constant while comparing unweighted searches", () => {
  expect(findRoute("BFS").path).toEqual(["S", "B", "T"]);
  expect(findRoute("DFS").path).toEqual(["S", "A", "C", "D", "T"]);
});
it("waits for settlement and revises the route after a toll change", () => {
  expect(findRoute("Dijkstra")).toMatchObject({
    path: ["S", "B", "C", "T"],
    cost: 6,
  });
  expect(findRoute("Dijkstra", 3)).toMatchObject({
    path: ["S", "A", "T"],
    cost: 4,
  });
});

it("keeps earlier tentative distances, parents and queues immutable on rewind", () => {
  const { moments } = findRoute("Dijkstra");
  const proposals = moments.filter((moment) => moment.node === "T");
  expect(proposals.map((moment) => moment.distances.get("T"))).toEqual([
    10, 6, 6,
  ]);
  expect(proposals.map((moment) => moment.parents.get("T"))).toEqual([
    "A",
    "C",
    "C",
  ]);
  expect(proposals[0]?.frontier).toEqual(["B", "T"]);
  expect(proposals[1]?.note).toContain("4 + 2 = 6 beats 10");
  expect(proposals[2]?.note).toBe("Settle T");
});
it("handles edits, zero-length paths, cycles, ties and unreachable vertices", () => {
  const search = (text: string, goal = "T") =>
    searchNetwork("BFS", parseNetwork(text, "S", goal, false));
  expect(search("S A\nS B\nA C\nC D\nD T")).toMatchObject({ cost: 4 });
  expect(search("S A\nT")).toMatchObject({ cost: Infinity, path: [] });
  expect(search("S", "S")).toMatchObject({ cost: 0, path: ["S"] });
  expect(search("S B\nB T\nS A\nA T\nB A").path).toEqual(["S", "A", "T"]);
  for (const line of [
    "S T -1",
    "S T NaN",
    "S T 1.2",
    "S T\nS T",
    "S S\nT",
    "S A",
  ]) {
    expect(() => parseNetwork(line, "S", "T", true)).toThrow();
  }
});
it("cross-checks weighted costs with all-pairs relaxation on small networks", () => {
  for (let seed = 0; seed < 48; seed++) {
    const ids = ["S", "A", "B", "C", "T"];
    const lines = [...ids];
    const costs = ids.map((_, i) =>
      ids.map((_, j) => (i === j ? 0 : Infinity)),
    );
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const code = (seed * 17 + i * 31 + j * 43 + i * j * 11) % 23;
        if (code < 8) continue;
        const from = code % 5 === 0 ? j : i,
          to = from === j ? i : j;
        const cost = code % 9;
        lines.push([ids[from], ids[to], cost].join(" "));
        costs[from]![to] = cost;
      }
    for (let k = 0; k < ids.length; k++)
      for (let i = 0; i < ids.length; i++)
        for (let j = 0; j < ids.length; j++)
          costs[i]![j] = Math.min(costs[i]![j]!, costs[i]![k]! + costs[k]![j]!);
    const result = searchNetwork(
      "Dijkstra",
      parseNetwork(lines.join("\n"), "S", "T", true),
    );
    expect(result.cost).toBe(costs[0]![4]);
  }
});
