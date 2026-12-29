import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArrayDataState } from "#/entities/dataStructures/array/model/arraySlice";
import type { TreeData } from "#/entities/dataStructures/node/model/nodeSlice";

type Mark = {
  id: string;
  value: string;
  label?: string;
  token?: string;
  x: number;
  y: number;
  z: number;
  size: number;
  level: number;
};
export type Snapshot = {
  objectId?: number;
  linear?: boolean;
  kind: "tree" | "list" | "graph" | "array" | "matrix";
  marks: Mark[];
  network?: {
    step: number;
    start: string;
    goal: string;
    visited: string[];
    frontier: string[];
    path: string[];
    travel?: { from: string; to: string };
  };
  edges: {
    from: string;
    to: string;
    label?: string;
    highlighted?: boolean;
    directed?: boolean;
  }[];
  width: number;
  height: number;
};

// Snapshot IDs are runtime IDs. Never infer identity from the displayed value.
export function nodeSnapshot(tree: TreeData): Snapshot | null {
  const { ids, entities } = tree.nodes;
  if (!ids.length || ids.length > 40) return null;
  const marks: Mark[] = [];
  const edges: Snapshot["edges"] = [];
  const graph = tree.type === ArgumentType.GRAPH;
  const list = tree.type === ArgumentType.LINKED_LIST;
  if (graph || list) {
    if (tree.edges.ids.length > 120) return null;
    const radius = Math.max(2, ids.length / 3);
    for (const [index, id] of ids.entries()) {
      const node = entities[id];
      if (!node || String(node.value).length > 4) return null;
      const phase = (index * 2 * Math.PI) / ids.length;
      marks.push({
        id,
        value: String(node.value),
        x: radius * Math.sin(phase),
        y: radius + 1 + radius * Math.cos(phase),
        z: 0.6 * Math.sin(phase * 2),
        size: 1.04,
        level: index / ids.length,
      });
    }
    for (const edge of Object.values(tree.edges.entities)) {
      if ((edge.isDirected && graph) || edge.label) return null;
      edges.push({ from: edge.sourceId, to: edge.targetId });
    }
    if (list) {
      edges.length = 0;
      for (const id of ids) {
        const child = entities[id]?.childrenIds[0];
        if (child) edges.push({ from: id, to: child, label: "next" });
      }
    }
    return {
      kind: list ? "list" : "graph",
      marks,
      edges,
      width: 2 * radius + 3,
      height: 2 * radius + 3,
    };
  }
  if (tree.type !== ArgumentType.BINARY_TREE) return null;
  const root = tree.rootId ?? ids[0]!;
  const visited = new Set<string>();
  const pending = [{ id: root, depth: 0, slot: 0 }];
  let maxDepth = 0;
  for (const { id, depth, slot } of pending) {
    if (visited.has(id)) continue;
    visited.add(id);
    const node = entities[id];
    if (!node || depth > 5 || String(node.value).length > 4) return null;
    maxDepth = Math.max(maxDepth, depth);
    marks.push({
      id,
      value: String(node.value),
      x: (slot + 0.5) / 2 ** depth - 0.5,
      y: depth,
      z: depth * 0.55,
      size: 1.1,
      level: depth / 5,
    });
    for (const [side, child] of node.childrenIds.entries()) {
      if (!child) continue;
      edges.push({ from: id, to: child, label: side === 0 ? "L" : "R" });
      pending.push({ id: child, depth: depth + 1, slot: slot * 2 + side });
    }
  }
  // Include temporarily detached nodes during a multi-write branch exchange.
  const orphaned = ids.filter((id) => !visited.has(id));
  const span = Math.max(5, 1.35 * 2 ** maxDepth, orphaned.length * 1.35);
  for (const mark of marks) {
    mark.x *= span;
    mark.y = 1.1 + (maxDepth - mark.y) * 2 + (orphaned.length ? 1.8 : 0);
  }
  for (const [index, id] of orphaned.entries()) {
    const node = entities[id];
    if (!node) return null;
    marks.push({
      id,
      value: String(node.value),
      x: (index - (orphaned.length - 1) / 2) * 1.3,
      y: 0.7,
      z: 1,
      size: 0.86,
      level: 1,
    });
    for (const [side, child] of node.childrenIds.entries())
      if (child)
        edges.push({ from: id, to: child, label: side === 0 ? "L" : "R" });
  }
  return {
    kind: "tree",
    marks,
    edges,
    width: span + 1.6,
    height: maxDepth * 2 + 3 + (orphaned.length ? 1.8 : 0),
  };
}

export function arraySnapshot(
  data: ArrayDataState,
  name: string,
): Snapshot | null {
  const root = data[name];
  if (!root || root.isNested) return null;
  const matrix = root.argType === ArgumentType.MATRIX || root.hasNested;
  if (!matrix && root.argType !== ArgumentType.ARRAY) return null;
  const rows = matrix ? root.childNames : [name];
  if (!rows?.length || rows.length > 24) return null;
  const marks: Mark[] = [];
  let columns = 0;
  for (const [rowIndex, rowName] of rows.entries()) {
    const row = data[rowName]?.nodes;
    if (!row || !row.ids.length || row.ids.length > (matrix ? 24 : 128))
      return null;
    columns = Math.max(columns, row.ids.length);
    for (const [index, id] of row.ids.entries()) {
      const node = row.entities[id],
        value = Number(node?.value);
      if (
        !node ||
        node.childName ||
        !Number.isFinite(value) ||
        marks.length >= 400
      )
        return null;
      marks.push({
        id,
        value: String(node.value),
        x: index,
        y: value,
        z: rowIndex,
        size: 0.8,
        level: 0,
      });
    }
  }
  const low = Math.min(0, ...marks.map((mark) => mark.y)),
    high = Math.max(1, ...marks.map((mark) => mark.y));
  if (!Number.isFinite(high - low)) return null;
  for (const mark of marks) {
    mark.level = (mark.y - low) / (high - low);
    if (matrix) {
      mark.x -= (columns - 1) / 2;
      mark.z -= (rows.length - 1) / 2;
      mark.size = 0.92;
      mark.y = 0.16 + mark.level * 0.82;
    } else {
      const angle = columns === 1 ? 0 : (mark.x / (columns - 1) - 0.5) * 4.5;
      mark.x = Math.sin(angle) * 6.7;
      mark.z = -Math.cos(angle) * 4.35;
      mark.size = Math.min(0.91, 21 / columns);
      mark.y = 0.28 + mark.level * 4.6;
    }
  }
  const extent = columns + rows.length;
  return {
    kind: matrix ? "matrix" : "array",
    marks,
    edges: [],
    width: matrix ? extent * 0.75 + 2 : 16,
    height: matrix ? extent * 0.58 + 3 : 9,
  };
}
