import { container, type RecordValue } from "#/features/sandbox/values";
import type { Snapshot } from "#/features/studio/liveSnapshot";

type Mark = Snapshot["marks"][number];
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const short = (value: unknown): value is string | number =>
  (finite(value) || (typeof value === "string" && !!value.trim())) &&
  String(value).length <= 6;

export function sequence(value: unknown): unknown[] | null {
  if (
    !container(value) ||
    value.more ||
    !["array", "list", "tuple"].includes(value.kind)
  )
    return null;
  const fields = Object.entries(value.fields);
  if (!fields.every(([key], index) => key === String(index))) return null;
  return fields.map(([, item]) => item);
}

// A slot, field or cell identifies the mark. Equal displayed values never merge.
function bars(numbers: number[]): Snapshot | null {
  const low = Math.min(0, ...numbers);
  const high = Math.max(1, ...numbers);
  if (!Number.isFinite(high - low)) return null;
  const spacing = Math.min(1, 16 / numbers.length);
  const marks = numbers.map((number, index) => {
    const level = (number - low) / (high - low);
    return {
      id: String(index),
      value: String(number),
      x: spacing * (index - (numbers.length - 1) / 2),
      y: 0.28 + level * 4.6,
      z: 0,
      size: 0.82 * spacing,
      level,
    };
  });
  return {
    kind: "array",
    marks,
    edges: [],
    width: Math.max(7, numbers.length * spacing + 2),
    height: 7,
    linear: true,
  };
}

function matrix(items: unknown[]): Snapshot | null {
  const rows = items.map(sequence);
  const columns = rows[0]?.length;
  if (
    !columns ||
    columns > 16 ||
    !rows.every(
      (row): row is number[] => row?.length === columns && row.every(finite),
    )
  )
    return null;
  const numbers = rows.flat();
  const low = Math.min(0, ...numbers);
  const high = Math.max(1, ...numbers);
  if (!Number.isFinite(high - low)) return null;
  const marks = rows.flatMap((row, rowIndex) =>
    row.map((number, index) => {
      const level = (number - low) / (high - low);
      return {
        id: rowIndex + ":" + index,
        value: String(number),
        x: index - (columns - 1) / 2,
        y: 0.16 + level * 0.82,
        z: rowIndex - (rows.length - 1) / 2,
        size: 0.92,
        level,
      };
    }),
  );
  return {
    kind: "matrix",
    marks,
    edges: [],
    width: (columns + rows.length) * 0.8 + 2,
    height: (columns + rows.length) * 0.6 + 3,
  };
}

function tiles(entries: [string, unknown][], record = false): Snapshot | null {
  if (!entries.every(([, item]) => short(item))) return null;
  const columns = Math.min(6, entries.length);
  const rows = Math.ceil(entries.length / columns);
  const marks = entries.map(([id, item], index) => ({
    id,
    value: String(item),
    label: record ? id : undefined,
    token: JSON.stringify(item),
    x: ((index % columns) - (columns - 1) / 2) * 1.75,
    y: 1.55 + (rows - 1 - Math.floor(index / columns)) * 2.2,
    z: 0,
    size: 1.24,
    level: index / Math.max(1, entries.length - 1),
  }));
  return {
    kind: "list",
    marks,
    edges: [],
    width: Math.max(6, columns * 1.75 + 1),
    height: rows * 2.2 + 2,
  };
}

function recordTiles(value: RecordValue): Snapshot | null {
  const entries = Object.entries(value.fields);
  if (!entries.length || entries.length > 16) return null;
  if (value.kind === "set") {
    if (!entries.every(([, item]) => short(item))) return null;
    return tiles(entries.map(([, item]) => [JSON.stringify(item), item]));
  }
  if (value.kind === "map") {
    const pairs = entries.map(([, item]) => sequence(item));
    if (
      !pairs.every(
        (pair): pair is [string | number, unknown] =>
          pair?.length === 2 && short(pair[0]),
      )
    )
      return null;
    const keys = new Set(pairs.map(([key]) => String(key)));
    if (keys.size !== pairs.length) return null;
    return tiles(
      pairs.map(([key, item]) => [String(key), item]),
      true,
    );
  }
  if (!entries.every(([key]) => short(key))) return null;
  return tiles(entries, true);
}

// Follow only a complete, acyclic, unshared chain or binary tree. A missing
// reference, extra child or cut must never appear as an empty branch.
function linked(root: RecordValue): Snapshot | null {
  const has = (node: RecordValue, key: string) =>
    Object.hasOwn(node.fields, key);
  const list = has(root, "next");
  const links = list ? ["next"] : ["left", "right"];
  const marks: Mark[] = [];
  const edges: Snapshot["edges"] = [];
  const known = new Set<number>();
  const pending = [{ node: root, slot: 0, depth: 0 }];
  let deepest = 0;
  for (const { node, slot, depth } of pending) {
    if (
      node.more ||
      known.has(node.$id) ||
      marks.length >= 16 ||
      depth > (list ? 8 : 4)
    )
      return null;
    known.add(node.$id);
    const id = String(node.$id);
    const label = has(node, "val") ? node.fields.val : node.fields.value;
    if (!short(label) || !links.every((key) => has(node, key))) return null;
    if (Object.keys(node.fields).length !== links.length + 1) return null;
    deepest = Math.max(deepest, depth);
    marks.push({
      id,
      value: String(label),
      token: JSON.stringify(label),
      x: list ? depth : (slot + 0.5) / 2 ** depth - 0.5,
      y: depth,
      z: 0,
      size: 1.16,
      level: depth / (list ? 8 : 4),
    });
    for (const [side, key] of links.entries()) {
      const child = node.fields[key];
      if (child === null) continue;
      if (!container(child)) return null;
      edges.push({
        from: id,
        to: String(child.$id),
        label: list ? "next" : side ? "R" : "L",
        directed: true,
      });
      pending.push({ node: child, slot: slot * 2 + side, depth: depth + 1 });
    }
  }
  const span = list
    ? Math.max(5, deepest * 2.45)
    : Math.max(5, 2 ** deepest * 1.8);
  for (const mark of marks) {
    mark.x = list ? (mark.x - deepest / 2) * 2.45 : mark.x * span;
    mark.y = list ? 1.5 : 1.15 + (deepest - mark.y) * 2;
  }
  return {
    kind: list ? "list" : "tree",
    marks,
    edges,
    width: span + 2,
    height: list ? 4 : deepest * 2 + 3,
  };
}

// Explicit interpretations only. A left shift is a series of slot changes;
// without element identity it is not proof of a dequeue operation.
export function ordered(
  value: unknown,
  view: "stack" | "queue",
): Snapshot | null {
  const items = sequence(value);
  if (!items || items.length > 16) return null;
  const snapshot = visual(value, true);
  if (!snapshot) return null;
  const stack = view === "stack";
  const length = Math.max(3, items.length);
  const marks = snapshot.marks.map((mark, index) => ({
    ...mark,
    label: String(index),
    x: stack ? 0 : (index - (items.length - 1) / 2) * 1.75,
    y: stack ? 1.55 + index * 2 : 1.55,
  }));
  return {
    ...snapshot,
    marks,
    width: stack ? 6 : length * 1.75 + 1,
    height: stack ? length * 2 + 1 : 4.2,
  };
}

export function visual(value: unknown, row = false): Snapshot | null {
  if (!container(value) || value.more) return null;
  const items = sequence(value);
  let snapshot: Snapshot | null;
  if (items) {
    if (
      items.length > 60 ||
      (items.length > 16 && (row || !items.every(finite)))
    )
      return null;
    if (!items.length)
      return {
        kind: "list",
        objectId: value.$id,
        marks: [],
        edges: [],
        width: 6,
        height: 4,
      };
    snapshot =
      !row && items.every(finite)
        ? bars(items)
        : (tiles(Object.entries(value.fields)) ?? matrix(items));
  } else if (["list", "array", "tuple"].includes(value.kind)) return null;
  else snapshot = linked(value) ?? recordTiles(value);
  return snapshot && { ...snapshot, objectId: value.$id };
}
