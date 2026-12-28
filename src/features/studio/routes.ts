export type Search = "BFS" | "DFS" | "Dijkstra";
type Edge = readonly [string, string, number];
export function findRoute(method: Search, toll = 9) {
  const weighted = method === "Dijkstra";
  const roads: Edge[] = weighted
    ? [
        ["S", "A", 1],
        ["A", "T", toll],
        ["S", "B", 2],
        ["B", "C", 2],
        ["C", "T", 2],
      ]
    : [
        ["S", "A", 1],
        ["S", "B", 1],
        ["A", "C", 1],
        ["C", "D", 1],
        ["D", "T", 1],
        ["B", "T", 1],
      ];
  const steps: string[] = [];
  const parent = new Map<string, string>();
  const distance = new Map([["S", 0]]);
  const seen = new Set<string>();
  const neighbors = (node: string) =>
    roads
      .flatMap(([from, to, cost]) => {
        if (from === node) return [{ to, cost }];
        if (!weighted && to === node) return [{ to: from, cost }];
        return [];
      })
      .sort((left, right) => left.to.localeCompare(right.to));
  function visit(node: string): boolean {
    seen.add(node);
    steps.push(node);
    if (node === "T") return true;
    for (const { to } of neighbors(node)) {
      if (seen.has(to)) continue;
      parent.set(to, node);
      distance.set(to, distance.get(node)! + 1);
      if (visit(to)) return true;
    }
    return false;
  }
  if (method === "DFS") visit("S");
  else {
    const queue = ["S"];
    while (queue.length) {
      if (weighted)
        queue.sort((left, right) => distance.get(left)! - distance.get(right)!);
      const node = queue.shift()!;
      seen.add(node);
      steps.push(node);
      if (node === "T") break;
      for (const { to, cost } of neighbors(node)) {
        const candidate = distance.get(node)! + cost;
        if (seen.has(to) || candidate >= (distance.get(to) ?? Infinity))
          continue;
        if (weighted)
          steps.push(
            node +
              " → " +
              to +
              " · " +
              distance.get(node) +
              " + " +
              cost +
              " = " +
              candidate,
          );
        distance.set(to, candidate);
        parent.set(to, node);
        if (!queue.includes(to)) queue.push(to);
      }
    }
  }
  const path = ["T"];
  while (path[0] !== "S") path.unshift(parent.get(path[0]!)!);
  return { roads, path, steps, cost: distance.get("T")! };
}
