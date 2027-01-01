import type { Snapshot } from "#/features/studio/liveSnapshot";
import { sequence } from "#/features/visualization/project";

import { container, type RecordValue } from "./values";

export type Mapping = {
  version: 1;
  id: string;
  links: string;
  to: string;
  weight: string;
};
const listKinds = new Set(["list", "tuple", "array"]);

function rows(value: unknown): RecordValue[] | null {
  if (!container(value) || value.more || !listKinds.has(value.kind))
    return null;
  const fields = Object.entries(value.fields);
  if (fields.length > 16 || !fields.every(([key], i) => key === String(i)))
    return null;
  const items = fields.map(([, item]) => item);
  return items.every(
    (item): item is RecordValue => container(item) && !item.more,
  )
    ? items
    : null;
}
function field(item: RecordValue, key: string) {
  return Object.hasOwn(item.fields, key) ? item.fields[key] : undefined;
}
function common(items: RecordValue[], check: (v: unknown) => boolean) {
  if (!items[0]) return [];
  return Object.keys(items[0].fields).filter(
    (key) =>
      key && key.length <= 80 && items.every((item) => check(field(item, key))),
  );
}
function validKey(value: unknown): value is string | number {
  return (
    ((typeof value === "string" && !!value.trim()) ||
      (typeof value === "number" && Number.isFinite(value))) &&
    String(value).length <= 4
  );
}
export function choices(value: unknown, links?: string) {
  const nodes = rows(value);
  if (!nodes?.length) return null;
  const ids = common(nodes, validKey);
  const lists = common(nodes, (entry) => rows(entry) !== null);
  if (!ids.length || !lists.length) return null;
  const collection = links ?? lists[0]!;
  const edges = nodes.flatMap((node) => rows(field(node, collection)) ?? []);
  return {
    ids,
    lists,
    targets: common(edges, validKey),
    weights: common(edges, Number.isFinite),
  };
}

type Result =
  | { error: string; snapshot?: never; summary?: never }
  | { error?: never; snapshot: Snapshot; summary: string[] };
// Only examine inert, bounded JSON observations. Mappings contain field names, never expressions.
export function mapGraph(value: unknown, mapping: Mapping): Result {
  const nodes = rows(value);
  const invalid = {
    error: "The selected fields are missing or incomplete at this step.",
  };
  if (
    mapping.version !== 1 ||
    !nodes?.length ||
    !mapping.id ||
    !mapping.links ||
    !mapping.to
  )
    return invalid;
  const ids = new Map<string | number, string>();
  const labels = new Set<string>();
  for (const node of nodes) {
    const id = field(node, mapping.id);
    if (!validKey(id)) return invalid;
    if (labels.has(String(id))) return { error: "Choose unique node IDs." };
    labels.add(String(id));
    ids.set(id, typeof id + ":" + id);
  }
  const edges: Snapshot["edges"] = [];
  const summary: string[] = [];
  const pairs = new Set<string>();
  for (const node of nodes) {
    const id = field(node, mapping.id);
    const links = rows(field(node, mapping.links));
    if (!validKey(id) || !links) return invalid;
    for (const link of links) {
      const to = field(link, mapping.to);
      if (!validKey(to) || !ids.has(to))
        return { error: "A destination does not match an observed node ID." };
      const key = JSON.stringify([id, to]);
      if (id === to || pairs.has(key) || edges.length >= 32)
        return {
          error:
            "Loops, overlapping edges or more than 32 connections need the text view.",
        };
      pairs.add(key);
      const weight = mapping.weight ? field(link, mapping.weight) : undefined;
      if (
        mapping.weight &&
        (typeof weight !== "number" ||
          !Number.isFinite(weight) ||
          String(weight).length > 4)
      )
        return { error: "Choose a short numeric weight or omit weights." };
      edges.push({
        directed: true,
        from: ids.get(id)!,
        to: ids.get(to)!,
        label: weight === undefined ? undefined : String(weight),
      });
      summary.push(
        String(id) +
          " → " +
          String(to) +
          (weight === undefined ? "" : " · " + String(weight)),
      );
    }
  }
  return layout(ids, edges, summary, container(value) ? value.$id : undefined);
}

function layout(
  ids: Map<string | number, string>,
  edges: Snapshot["edges"],
  summary: string[],
  objectId?: number,
): Result {
  // Sort by identity so changes in input order don't rotate the entire graph.
  const radius = Math.max(2.4, ids.size / 3);
  const marks = [...ids.keys()].sort().map((id, i) => {
    const angle = (2 * Math.PI * i) / ids.size;
    return {
      id: ids.get(id)!,
      value: String(id),
      x: radius * Math.sin(angle),
      y: radius + 1 + radius * Math.cos(angle),
      z: 0.6 * Math.sin(2 * angle),
      size: 1.04,
      level: i / ids.size,
    };
  });
  return {
    snapshot: {
      kind: "graph",
      objectId,
      marks,
      edges,
      width: radius * 2 + 4,
      height: radius * 2 + 3,
    },
    summary,
  };
}

export type GraphView = "edges" | "adjacency";

// A matrix is not evidence of a graph. This conversion runs only after
// explicit selection. Adjacency rows are indexed from zero, including isolates.
export function graphView(value: unknown, view: GraphView): Snapshot | null {
  const rows = sequence(value);
  if (!container(value) || !rows?.length || rows.length > 16) return null;
  const ids = new Map<string | number, string>();
  const edges: Snapshot["edges"] = [];
  const pairs = new Set<string>();
  const labels = new Set<string>();
  function add(id: string | number) {
    if (ids.has(id)) return true;
    if (labels.has(String(id)) || ids.size === 16) return false;
    labels.add(String(id));
    ids.set(id, typeof id + ":" + id);
    return true;
  }
  const adjacent = view === "adjacency";
  if (adjacent) rows.forEach((_, index) => add(index));
  for (const [index, row] of rows.entries()) {
    const data = sequence(row);
    if (!data || (!adjacent && (data.length < 2 || data.length > 3)))
      return null;
    const source = adjacent ? index : data[0];
    if (!validKey(source) || !add(source)) return null;
    for (const entry of adjacent ? data : [data.slice(1)]) {
      const pair = adjacent ? (sequence(entry) ?? [entry]) : data.slice(1);
      const [to, weight] = pair;
      if (
        !validKey(to) ||
        to === source ||
        pair.length > 2 ||
        edges.length === 32
      )
        return null;
      if (adjacent ? !ids.has(to) : !add(to)) return null;
      if (
        pair.length === 2 &&
        (typeof weight !== "number" || !validKey(weight))
      )
        return null;
      const from = ids.get(source)!;
      const target = ids.get(to)!;
      const key = JSON.stringify([from, target]);
      if (pairs.has(key)) return null;
      pairs.add(key);
      edges.push({
        from,
        to: target,
        directed: true,
        label: weight === undefined ? undefined : String(weight),
      });
    }
  }
  return layout(ids, edges, [], value.$id).snapshot ?? null;
}

// A predecessor table is an explicit overlay, never a guess about traversal.
// Keep the observed topology unchanged if any entry is ambiguous or missing.
export function predecessorView(graph: Snapshot, value: unknown) {
  if (graph.kind !== "graph" || !container(value) || value.more) return;
  const indexed = sequence(value);
  const names = new Map(graph.marks.map((mark) => [mark.value, mark.id]));
  if (indexed) {
    if (
      indexed.length !== names.size ||
      !indexed.every(
        (_, index) => names.get(String(index)) === "number:" + index,
      )
    )
      return;
  } else if (!["object", "dict"].includes(value.kind)) return;
  const highlighted = new Map<string, string>();
  const summary: string[] = [];
  for (const [target, parent] of Object.entries(value.fields)) {
    const to = names.get(target);
    if (!to) return;
    if (parent === null || (parent === -1 && !names.has("-1"))) continue;
    if (!validKey(parent)) return;
    const from = names.get(String(parent));
    if (
      !from ||
      from !== typeof parent + ":" + parent ||
      !graph.edges.some((edge) => edge.from === from && edge.to === to)
    )
      return;
    highlighted.set(to, from);
    summary.push(String(parent) + " → " + target);
  }
  return {
    snapshot: {
      ...graph,
      edges: graph.edges.map((edge) => ({
        ...edge,
        highlighted: highlighted.get(edge.to) === edge.from,
      })),
    },
    summary,
  };
}
