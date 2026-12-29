import type { Snapshot } from "./liveSnapshot";
import type { Network, Search, searchNetwork } from "./routes";

// Positions in the home camera's plane, plus depth. Both unweighted searches
// use the same landmarks so a change of search preserves spatial orientation.
type Layout = Record<string, [number, number, number]>;
const endpoints = { S: [-6.15, 0, 0], T: [6.15, 0, 0] } satisfies Layout;
const unweighted: Layout = {
  ...endpoints,
  A: [-3.65, 2.25, -2.3],
  C: [0, 3.55, -3.2],
  D: [3.65, 2.25, -2.3],
  E: [-1.52, 1.02, 0.6],
  V: [1.52, 1.02, 0.6],
  B: [0, -0.75, 1.5],
  G: [-3.65, -2.23, 2.1],
  H: [3.65, -2.23, 2.1],
  I: [0, -3.55, 3.6],
};
const weighted: Layout = {
  ...endpoints,
  A: [0, 3.5, -3.4],
  B: [-3.2, -2, 1.6],
  C: [3.2, -2, 1.6],
  E: [-1.55, 0.85, 0.4],
  F: [1.55, 0.85, 0.4],
  G: [0, -3.7, 3.6],
};

export const networkElevation = 0.43;
export function networkSnapshot(
  map: Network,
  method: Search,
  trace: ReturnType<typeof searchNetwork>,
  step: number,
): Snapshot {
  const moment = trace.moments[step]!;
  const path = step === trace.moments.length - 1 ? trace.path : [];
  // A queue pop can jump between unrelated stations. Only trace a pulse along
  // a road that the search actually followed, including a DFS return.
  const source =
    moment.action === "return"
      ? trace.moments[step - 1]?.node
      : moment.action === "discover" || method === "DFS"
        ? moment.from
        : undefined;
  return networkView(map, method, moment.parents, {
    step,
    start: map.start,
    goal: map.goal,
    visited: moment.visited,
    frontier: moment.frontier,
    path,
    travel: source ? { from: source, to: moment.node } : undefined,
  });
}

export function networkView(
  map: Network,
  method: Search,
  parents: Map<string, string>,
  network: NonNullable<Snapshot["network"]>,
): Snapshot {
  const { path } = network;
  const layout = [unweighted, weighted].find(
    (candidate) =>
      Object.keys(candidate).length === map.vertices.length &&
      map.vertices.every((name) => Object.hasOwn(candidate, name)),
  );
  const marks = map.vertices.map((name, index) => {
    const angle = (index * 2 * Math.PI) / map.vertices.length;
    const [left, up, depth] = layout?.[name] ?? [
      5.85 * Math.sin(angle),
      3.5 * Math.cos(angle),
      -3 * Math.cos(angle) + 0.6 * Math.sin(angle * 3),
    ];
    return {
      id: name,
      value: name,
      x: left,
      y:
        4 +
        (up + depth * Math.sin(networkElevation)) / Math.cos(networkElevation),
      z: depth,
      size: name === map.start || name === map.goal ? 1.42 : 1.15,
      level: 0.54 + left * 0.07 + up * 0.023,
    };
  });
  const connects = (source: string, target: string) =>
    path.length
      ? path.indexOf(source) >= 0 && path[path.indexOf(source) + 1] === target
      : parents.get(target) === source;
  const edges = map.roads.map(([from, to, cost]) => ({
    from,
    to,
    label: method === "Dijkstra" ? String(cost) : undefined,
    highlighted: connects(from, to) || (!map.directed && connects(to, from)),
    directed: map.directed,
  }));
  return { kind: "graph", width: 15.6, height: 9.65, marks, edges, network };
}
