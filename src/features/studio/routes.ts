export type Search = "BFS" | "DFS" | "Dijkstra";
export type Edge = readonly [string, string, number];
export function exampleRoads(method: Search, toll = 9) {
  const weighted = method === "Dijkstra";
  const roads: Edge[] = weighted
    ? [
        ["S", "A", 1],
        ["A", "T", toll],
        ["S", "B", 2],
        ["B", "C", 2],
        ["C", "T", 2],
        ["B", "E", 5],
        ["E", "F", 5],
        ["F", "T", 2],
        ["C", "F", 3],
        ["B", "G", 5],
        ["G", "C", 1],
      ]
    : [
        ["S", "A", 1],
        ["S", "B", 1],
        ["A", "C", 1],
        ["C", "D", 1],
        ["D", "T", 1],
        ["B", "T", 1],
        ["A", "E", 1],
        ["C", "E", 1],
        ["C", "V", 1],
        ["D", "V", 1],
        ["E", "V", 1],
        ["E", "B", 1],
        ["V", "B", 1],
        ["S", "G", 1],
        ["G", "B", 1],
        ["G", "I", 1],
        ["B", "I", 1],
        ["I", "H", 1],
        ["H", "B", 1],
        ["H", "T", 1],
      ];
  return roads;
}

export type Network = {
  roads: Edge[];
  vertices: string[];
  directed: boolean;
  start: string;
  goal: string;
};
export type Moment = {
  action: "start" | "visit" | "return" | "discover";
  node: string;
  from?: string;
  note: string;
  frontier: string[];
  distances: Map<string, number>;
  parents: Map<string, string>;
  visited: string[];
};
export function parseNetwork(
  text: string,
  start: string,
  goal: string,
  directed: boolean,
): Network {
  const vertices = new Set<string>();
  const roads: Edge[] = [];
  const pairs = new Set<string>();
  for (const line of text.trim().split(/\n/)) {
    if (!line.trim()) continue;
    const [from, to, amount, extra] = line.trim().split(/\s+/);
    const valid = (id: string) => /^[a-zA-Z0-9]{1,3}$/.test(id);
    if (!from || !valid(from) || (to && !valid(to)) || extra)
      throw Error(
        "Use one to three letters or digits per station and one road per line.",
      );
    vertices.add(from);
    if (!to) continue;
    const cost = Number(amount ?? 1);
    if (
      !Number.isFinite(cost) ||
      !Number.isInteger(cost) ||
      cost < 0 ||
      cost > 999
    )
      throw Error("Use whole costs from 0 to 999.");
    if (from === to) throw Error("Connect two different stations.");
    const key = [from, to].sort().join(":");
    if (pairs.has(key)) throw Error("Use one road per pair of stations.");
    pairs.add(key);
    vertices.add(to);
    roads.push([from, to, cost]);
  }
  if (vertices.size > 12 || roads.length > 24)
    throw Error("Keep the demo readable with up to 12 stations and 24 roads.");
  if (!vertices.has(start) || !vertices.has(goal))
    throw Error("Start and goal must both appear in the map.");
  return { roads, vertices: [...vertices].sort(), start, goal, directed };
}

export function searchNetwork(
  method: Search,
  { roads, vertices, start, goal, directed }: Network,
) {
  const weighted = method === "Dijkstra";
  const moments: Moment[] = [];
  const parent = new Map<string, string>();
  const distance = new Map([[start, 0]]);
  const seen = new Set<string>();
  const frontier = [start];
  const neighbors = (node: string) =>
    roads
      .flatMap(([origin, target, cost]) =>
        origin === node
          ? [{ to: target, cost }]
          : !directed && target === node
            ? [{ to: origin, cost }]
            : [],
      )
      .sort((left, right) =>
        left.to < right.to ? -1 : left.to > right.to ? 1 : 0,
      );
  function capture(
    action: Moment["action"],
    node: string,
    note: string,
    from?: string,
  ) {
    moments.push({
      action,
      node,
      note,
      from,
      frontier: [...frontier],
      parents: new Map(parent),
      distances: new Map(distance),
      visited: [...seen],
    });
  }
  function visit(node: string): boolean {
    seen.add(node);
    capture("visit", node, "Visit " + node, parent.get(node));
    if (node === goal) return true;
    for (const { to } of neighbors(node)) {
      if (seen.has(to)) continue;
      parent.set(to, node);
      distance.set(to, distance.get(node)! + 1);
      frontier.push(to);
      if (visit(to)) return true;
      frontier.pop();
      capture("return", node, "Return to " + node);
    }
    return false;
  }
  if (method === "DFS") visit(start);
  else {
    capture("start", start, "Start at " + start);
    while (frontier.length) {
      const node = frontier.shift()!;
      seen.add(node);
      capture(
        "visit",
        node,
        (weighted ? "Settle " : "Visit ") + node,
        parent.get(node),
      );
      if (node === goal) break;
      for (const { to, cost } of neighbors(node)) {
        const current = distance.get(node)!;
        const next = current + (weighted ? cost : 1);
        const old = distance.get(to);
        if (seen.has(to) || next >= (old ?? Infinity)) continue;
        distance.set(to, next);
        parent.set(to, node);
        if (!frontier.includes(to)) frontier.push(to);
        if (weighted)
          frontier.sort(
            (left, right) => distance.get(left)! - distance.get(right)!,
          );
        capture(
          "discover",
          to,
          weighted
            ? node +
                " → " +
                to +
                " · " +
                current +
                " + " +
                cost +
                " = " +
                next +
                (old === undefined ? "" : " beats " + old)
            : "Queue " + to + " at depth " + next,
          node,
        );
      }
    }
  }
  const path = seen.has(goal) ? [goal] : [];
  while (path.length && path[0] !== start) path.unshift(parent.get(path[0]!)!);
  const steps = moments
    .filter((step) => weighted || step.note.startsWith("Visit"))
    .map((step) => (weighted ? step.note : step.node));
  return {
    vertices,
    roads,
    path,
    steps,
    moments,
    cost: distance.get(goal) ?? Infinity,
  };
}
export function findRoute(method: Search, toll = 9) {
  const roads = exampleRoads(method, toll);
  return searchNetwork(method, {
    roads,
    start: "S",
    goal: "T",
    directed: method === "Dijkstra",
    vertices: [
      ...new Set(roads.flatMap(([origin, target]) => [origin, target])),
    ].sort(),
  });
}
