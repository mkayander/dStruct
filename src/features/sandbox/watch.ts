import { container, type RecordValue } from "./values";

export { container, type RecordValue } from "./values";
export { visual } from "#/features/visualization/project";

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
    const entries = Object.entries(value.fields);
    const fields = entries
      .slice(0, 16)
      .map(
        ([key, item]) => (list ? "" : key + " = ") + display(item, depth + 1),
      );
    if (value.more || fields.length < entries.length) fields.push("…");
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
