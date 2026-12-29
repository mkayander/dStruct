import type { Moment, Search } from "./routes";

// Each fragment assumes sorted neighbors and a frontier seeded with start.
export function graphCode(method: Search, moment: Moment, python: boolean) {
  if (method === "DFS") {
    return {
      source: python
        ? `def visit(node):
    seen.add(node)
    if node == goal:
        return True
    for other in neighbors(node):
        if other in seen:
            continue
        parent[stations.index(other)] = node
        if visit(other):
            return True
    return False`
        : `function visit(node) {
  seen.add(node)
  if (node === goal) return true
  for (const other of neighbors(node)) {
    if (seen.has(other)) continue
    parent[stations.indexOf(other)] = node
    if (visit(other)) return true
  }
  return false
}`,
      line: moment.action === "return" ? (python ? 9 : 7) : 2,
    };
  }
  const weighted = method === "Dijkstra";
  const source = python
    ? `frontier = [start]
dist = {start: 0}
while frontier:
    node = frontier.pop(0)
    if node == goal:
        break
    for other, cost in neighbors(node):
        step = dist[node] + ${weighted ? "cost" : "1"}
        if step >= dist.get(other, float("inf")):
            continue
        dist[other] = step
        parent[stations.index(other)] = node
        if other not in frontier:
            frontier.append(other)${weighted ? "\n        frontier.sort(key=dist.get)" : ""}`
    : `const frontier = [start]
const dist = new Map([[start, 0]])
while (frontier.length) {
  const node = frontier.shift()
  if (node === goal) break
  for (const [other, cost] of neighbors(node)) {
    const step = dist.get(node) + ${weighted ? "cost" : "1"}
    if (step >= (dist.get(other) ?? Infinity)) continue
    dist.set(other, step)
    parent[stations.indexOf(other)] = node
    if (!frontier.includes(other)) frontier.push(other)${weighted ? "\n    frontier.sort((a, b) => dist.get(a) - dist.get(b))" : ""}
  }
}`;
  const line =
    moment.action === "start"
      ? 1
      : moment.action === "visit"
        ? 4
        : weighted
          ? python
            ? 11
            : 9
          : python
            ? 14
            : 11;
  return { source, line };
}
