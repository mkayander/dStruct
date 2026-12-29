import { expect, it } from "vitest";

import { networkElevation, networkSnapshot } from "./networkSnapshot";
import {
  exampleRoads,
  type Network,
  parseNetwork,
  type Search,
  searchNetwork,
} from "./routes";
import { liveCue } from "./scene/liveCue";

function snapshots(
  method: Search,
  map: Network = parseNetwork(
    exampleRoads(method)
      .map((road) => road.join(" "))
      .join("\n"),
    "S",
    "T",
    method === "Dijkstra",
  ),
) {
  const trace = searchNetwork(method, map);
  return trace.moments.map((_, index) =>
    networkSnapshot(map, method, trace, index),
  );
}

it("preserves station positions and stereo cues between BFS and DFS", () => {
  const [bfs] = snapshots("BFS");
  const [dfs] = snapshots("DFS");
  expect(bfs!.marks).toEqual(dfs!.marks);
  expect(liveCue(bfs!, "S")!.x).toBeLessThan(0);
  expect(liveCue(bfs!, "T")!.x).toBeGreaterThan(0);
  expect(liveCue(bfs!, "S")!.v).toBeLessThan(liveCue(bfs!, "T")!.v);
});

it.each(["DFS", "BFS", "Dijkstra"] as const)(
  "keeps %s landmarks distinct and its final highlights on the solution",
  (method) => {
    const frames = snapshots(method);
    const last = frames.at(-1)!;
    const path = last.network!.path;
    expect(frames[0]!.network!.path).toEqual([]);
    expect(last.edges.filter((edge) => edge.highlighted)).toHaveLength(
      path.length - 1,
    );
    for (const [index, node] of path.slice(1).entries()) {
      expect(last.edges).toContainEqual(
        expect.objectContaining({
          from: path[index],
          to: node,
          highlighted: true,
        }),
      );
    }
    const project = (point: (typeof last.marks)[number]) =>
      (point.y - 4) * Math.cos(networkElevation) -
      point.z * Math.sin(networkElevation);
    for (const station of last.marks) {
      expect(Math.abs(station.x) + station.size / 2).toBeLessThan(
        last.width / 2,
      );
      expect(Math.abs(project(station)) + station.size / 2).toBeLessThan(
        last.height / 2,
      );
      for (const other of last.marks) {
        if (other !== station)
          expect(
            Math.hypot(station.x - other.x, project(station) - project(other)),
          ).toBeGreaterThan((station.size + other.size) / 2);
      }
    }
  },
);

it("follows the true parent on discovery and backtracks out of a DFS dead end", () => {
  const map = parseNetwork("S A\nS B\nB T", "S", "T", false);
  expect(snapshots("DFS", map).map((frame) => frame.network?.travel)).toEqual([
    undefined,
    { from: "S", to: "A" },
    { from: "A", to: "S" },
    { from: "S", to: "B" },
    { from: "B", to: "T" },
  ]);
  const bfs = snapshots("BFS", map);
  expect(bfs[3]?.network?.travel).toEqual({ from: "S", to: "B" });
  expect(bfs[4]?.network?.travel).toBeUndefined();
});

it("replaces a tentative edge when Dijkstra finds a cheaper approach", () => {
  const frames = snapshots("Dijkstra");
  const incoming = frames
    .slice(-3)
    .map((frame) =>
      frame.edges
        .filter((edge) => edge.highlighted && edge.to === "T")
        .map((edge) => edge.from),
    );
  expect(incoming).toEqual([["A"], ["C"], ["C"]]);
});
