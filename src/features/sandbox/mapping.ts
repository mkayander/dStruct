import type { Snapshot } from "#/features/studio/liveSnapshot";

import { container, type RecordValue } from "./watch";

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
      const key = JSON.stringify([id, to].sort());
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
  // Sort by identity so changes in input order don't rotate the entire graph.
  const radius = Math.max(2.4, nodes.length / 3);
  const marks = [...ids.keys()].sort().map((id, i) => {
    const angle = (2 * Math.PI * i) / nodes.length;
    return {
      id: ids.get(id)!,
      value: String(id),
      x: radius * Math.sin(angle),
      y: radius + 1 + radius * Math.cos(angle),
      z: 0.6 * Math.sin(2 * angle),
      size: 1.04,
      level: i / nodes.length,
    };
  });
  return {
    snapshot: {
      kind: "graph",
      marks,
      edges,
      width: radius * 2 + 4,
      height: radius * 2 + 3,
    },
    summary,
  };
}
