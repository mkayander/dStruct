export type Comparison = "matches" | "differs" | "invalid" | "unchecked";

// These are the only wire values with exact JSON round trips. Objects can
// lose key types or getters and sequences can represent a typed view.
function exact(value: unknown) {
  return (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "string" ||
    (typeof value === "number" &&
      Number.isSafeInteger(value) &&
      !Object.is(value, -0))
  );
}
export function compare(
  expected: string,
  returned?: string,
): Comparison | undefined {
  const source = expected.trim();
  if (!source) return;
  let target: unknown;
  try {
    target = JSON.parse(source);
  } catch {
    return "invalid";
  }
  if (!exact(target) || (typeof target === "number" && !/^-?\d+$/.test(source)))
    return "unchecked";
  if (returned === undefined) return;
  try {
    const actual: unknown = JSON.parse(returned);
    if (
      !exact(actual) ||
      (typeof actual === "number" && !/^-?\d+$/.test(returned.trim()))
    )
      return "unchecked";
    return Object.is(target, actual) ? "matches" : "differs";
  } catch {
    return "unchecked";
  }
}
