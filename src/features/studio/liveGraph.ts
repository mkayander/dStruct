import type { ArrayDataState } from "#/entities/dataStructures/array/model/arraySlice";
import type { CallFrame } from "#/features/callstack/model/callstackSlice";

import type { GraphExample } from "./graphExamples";
import { networkView } from "./networkSnapshot";
import { exampleRoads, parseNetwork } from "./routes";

// The reviewed programs expose their predecessor table as a tracked argument.
// Never run a reference search to fill gaps in a learner's actual execution.
export function liveGraph(
  example: GraphExample,
  arrays: ArrayDataState,
  frame: CallFrame | undefined,
  step: number,
  result: string | number | null,
) {
  const roads = arrays.roads?.nodes;
  const table = arrays.parent?.nodes;
  if (!roads || !table || roads.ids.length > 24) return null;
  const stations = [
    ...new Set(
      exampleRoads(example.method).flatMap(([from, to]) => [from, to]),
    ),
  ].sort();
  if (table.ids.length !== stations.length) return null;
  const rows = roads.ids.map((id) => roads.entities[id]?.value);
  if (
    !rows.every(
      (row) => typeof row === "string" && /^[A-Z] [A-Z] \d{1,3}$/.test(row),
    )
  )
    return null;
  try {
    const map = parseNetwork(
      [...rows, ...stations].join("\n"),
      "S",
      "T",
      example.method === "Dijkstra",
    );
    if (map.vertices.length !== stations.length) return null;
    const parents = new Map<string, string>();
    let active: string | undefined;
    for (const [index, id] of table.ids.entries()) {
      const target = stations[index]!;
      const from = table.entities[id]?.value;
      if (frame && "nodeId" in frame && frame.nodeId === id) active = target;
      if (from === "-") continue;
      if (
        typeof from !== "string" ||
        !map.roads.some(
          ([left, right]) =>
            (left === from && right === target) ||
            (!map.directed && right === from && left === target),
        )
      )
        return null;
      parents.set(target, from);
    }
    const candidate =
      typeof result === "string"
        ? result
            .replace(/^'(.+)'$/, "$1")
            .replace(/^\d+ · /, "")
            .split(" → ")
        : [];
    const path =
      candidate[0] === map.start &&
      candidate.at(-1) === map.goal &&
      new Set(candidate).size === candidate.length &&
      candidate
        .slice(1)
        .every((node, index) => parents.get(node) === candidate[index])
        ? candidate
        : [];
    const source = active && parents.get(active);
    const snapshot = networkView(map, example.method, parents, {
      step,
      start: map.start,
      goal: map.goal,
      path,
      visited: [],
      frontier: [],
      travel:
        active && source && frame?.name === "setVal"
          ? { from: source, to: active }
          : undefined,
    });
    const detail = path.length
      ? path.join(" → ")
      : source
        ? source + " → " + active
        : active;
    return { snapshot, active, detail };
  } catch {
    // Invalid edits remain inspectable as raw arrays in 2D.
    return null;
  }
}
