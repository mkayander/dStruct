import { expect, it } from "vitest";

import { findRoute } from "./routes";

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
