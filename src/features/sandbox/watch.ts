import type { Snapshot } from "#/features/studio/liveSnapshot";

export type RecordValue = {
  kind: string;
  fields: Record<string, unknown>;
  $id: number;
  more: boolean;
};
export function container(value: unknown): value is RecordValue {
  return (
    !!value &&
    typeof value === "object" &&
    "fields" in value &&
    value.fields !== null &&
    typeof value.fields === "object" &&
    "kind" in value &&
    typeof value.kind === "string" &&
    "$id" in value &&
    Number.isSafeInteger(value.$id)
  );
}
export function unpack(text: string) {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
export function display(value: unknown, depth = 0): string {
  if (depth > 6) return "…";
  if (container(value)) {
    const list = ["list", "array", "tuple", "set"].includes(value.kind);
    const fields = Object.entries(value.fields)
      .slice(0, 16)
      .map(
        ([key, item]) => (list ? "" : key + " = ") + display(item, depth + 1),
      );
    if (value.more) fields.push("…");
    return (list ? "[" : "{") + fields.join(", ") + (list ? "]" : "}");
  }
  if (value && typeof value === "object") {
    if ("$ref" in value && typeof value.$ref === "number")
      return "↩ #" + value.$ref;
    if ("$cut" in value) return "…";
    if ("$type" in value && typeof value.$type === "string")
      return "value" in value && typeof value.value === "string"
        ? value.value
        : value.$type;
    if ("$accessor" in value) return "Getter";
  }
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function inspect(text: string) {
  const root = unpack(text);
  const variables =
    container(root) && ["object", "dict"].includes(root.kind)
      ? Object.entries(root.fields)
      : [["return", root] as const];
  // Only resolve IDs within this observation. Do not copy or follow cyclic references.
  const byId = new Map<number, RecordValue>();
  function collect(value: unknown, depth: number) {
    if (depth > 6 || !container(value) || byId.has(value.$id)) return;
    byId.set(value.$id, value);
    for (const child of Object.values(value.fields)) collect(child, depth + 1);
  }
  collect(root, 0);
  return variables.map(([name, value]) => ({
    name,
    value:
      value &&
      typeof value === "object" &&
      "$ref" in value &&
      typeof value.$ref === "number"
        ? (byId.get(value.$ref) ?? value)
        : value,
    text: display(value),
  }));
}

export function visual(value: unknown): Snapshot | null {
  if (!container(value) || value.more) return null;
  const fields = Object.entries(value.fields);
  if (!fields.length || fields.length > 16) return null;
  if (
    ["list", "array", "tuple"].includes(value.kind) &&
    fields.every(
      ([key, item], index) =>
        key === String(index) &&
        typeof item === "number" &&
        Number.isFinite(item),
    )
  ) {
    const numbers = fields.map(([, item]) => Number(item));
    const low = Math.min(0, ...numbers),
      high = Math.max(1, ...numbers);
    if (!Number.isFinite(high - low)) return null;
    return {
      kind: "array",
      edges: [],
      width: 16,
      height: 9,
      marks: numbers.map((number, index) => {
        const angle = 4.5 * (index / Math.max(1, numbers.length - 1) - 0.5);
        const level = (number - low) / (high - low);
        return {
          id: String(index),
          value: String(number),
          x: 6.7 * Math.sin(angle),
          y: 0.28 + level * 4.6,
          z: -4.35 * Math.cos(angle),
          size: 0.9,
          level,
        };
      }),
    };
  }
  return null;
}
