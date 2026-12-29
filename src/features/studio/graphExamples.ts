import { graphCode } from "./graphCode";
import { findRoute } from "./routes";

export const graphExamples = [
  {
    method: "BFS",
    toll: 9,
    id: "graph-bfs-v1",
    slug: "studio-graph-bfs-v1",
    title: "Breadth-first search",
  },
  {
    method: "DFS",
    toll: 9,
    id: "graph-dfs-v1",
    slug: "studio-graph-dfs-v1",
    title: "Depth-first search",
  },
  {
    method: "Dijkstra",
    toll: 9,
    id: "graph-cost-v1",
    slug: "studio-graph-cost-v1",
    title: "Dijkstra’s cheapest route",
  },
  {
    method: "Dijkstra",
    toll: 3,
    id: "graph-toll-v1",
    slug: "studio-graph-toll-v1",
    title: "Dijkstra with a lower toll",
  },
] as const;
export type GraphExample = (typeof graphExamples)[number];

export function graphInputs(example: GraphExample) {
  const trace = findRoute(example.method, example.toll);
  const roads = trace.roads.map((road) => road.join(" "));
  const parent = trace.vertices.map(() => "-");
  const expected =
    (example.method === "Dijkstra" ? trace.cost + " · " : "") +
    trace.path.join(" → ");
  return { roads, parent, expected, trace };
}

// Embed the same search shown on Home in the two runnable Playground wrappers.
// The predecessor table is an argument so the existing workers capture writes.
export function graphProgram(example: GraphExample, python: boolean) {
  const { trace } = graphInputs(example);
  const method = example.method;
  const weighted = method === "Dijkstra";
  const recursive = method === "DFS";
  const fragment = graphCode(method, trace.moments[0]!, python).source;
  const indent = python ? "    " : "  ";
  const search = fragment
    .split("\n")
    .map((line) => indent + line)
    .join("\n");
  const stations = JSON.stringify(trace.vertices);
  if (python)
    return `def run(roads, parent):
    start, goal = "S", "T"
    stations = ${stations}
    graph = {name: [] for name in stations}
    for road in roads:
        left, right, weight = road.split()
        cost = int(weight)
        if cost < 0:
            raise ValueError("Use nonnegative road costs")
        graph[left].append((right, cost))${weighted ? "" : "\n        graph[right].append((left, cost))"}

    def neighbors(node):
        return ${recursive ? "[name for name, cost in sorted(graph[node])]" : "sorted(graph[node])"}
${recursive ? "\n    seen = set()" : ""}
${search}
${recursive ? "    visit(start)\n" : ""}
    path = [goal]
    while path[-1] != start:
        previous = parent[stations.index(path[-1])]
        if previous == "-":
            return "No route"
        path.append(previous)
    return ${weighted ? 'str(dist[goal]) + " · " + ' : ""}" → ".join(reversed(path))`;
  return `return function run(roads, parent) {
  const start = "S", goal = "T"
  const stations = ${stations}
  const graph = new Map(stations.map(name => [name, []]))
  for (const road of roads) {
    const [left, right, weight] = road.trim().split(/\\s+/)
    const cost = Number(weight)
    if (!Number.isInteger(cost) || cost < 0) throw Error("Use nonnegative whole road costs")
    graph.get(left).push([right, cost])${weighted ? "" : "\n    graph.get(right).push([left, cost])"}
  }
  function neighbors(node) {
    return graph.get(node).sort()${recursive ? ".map(([name]) => name)" : ""}
  }
${recursive ? "\n  const seen = new Set()" : ""}
${search}
${recursive ? "  visit(start)\n" : ""}
  const path = [goal]
  while (path.at(-1) !== start) {
    const previous = parent[stations.indexOf(path.at(-1))]
    if (previous === "-") return "No route"
    path.push(previous)
  }
  return ${weighted ? 'dist.get(goal) + " · " + ' : ""}path.reverse().join(" → ")
}`;
}
