import type { TraceStep } from "./replay";
import { container } from "./watch";

// A range ends on its committed event. Every preceding observation in it
// must have the same invocation and no changes. Never infer a swap.
export function checkpoints(
  steps: readonly TraceStep[],
  stops?: ReadonlySet<number>,
) {
  const group = new Uint16Array(steps.length);
  const ends = new Uint16Array(steps.length);
  let count = 0;
  let previous: number | undefined;
  let context = false;
  for (const [index, step] of steps.entries()) {
    const { event, changes } = step;
    const frame = step.frames.at(-1)?.id;
    const line =
      event.kind === "line" &&
      event.phase === "after" &&
      event.frame === frame &&
      event.line > 0;
    const allowed =
      frame !== undefined &&
      !step.partial &&
      !stops?.has(index) &&
      !changes.some((change) => change.kind === "unavailable") &&
      (line ||
        (event.kind === "highlight" &&
          event.frame === frame &&
          event.line > 0));
    if (!context || !allowed || previous !== frame) count++;
    group[index] = count - 1;
    ends[count - 1] = index;
    context = allowed && !changes.length;
    previous = frame;
  }
  return { group, ends: ends.subarray(0, count) };
}

export function position(
  map: ReturnType<typeof checkpoints>,
  index: number,
  raw: boolean,
) {
  const group = map.group[index] ?? 0;
  const start = group ? map.ends[group - 1]! + 1 : 0;
  const end = map.ends[group] ?? 0;
  const target = (value: number) => (raw ? value : (map.ends[value] ?? index));
  const current = raw ? index : group;
  const count = raw ? map.group.length : map.ends.length;
  return {
    current,
    count,
    start,
    end,
    target,
    previous: current > 0 ? target(current - 1) : undefined,
    // After leaving Details in the middle of a group, visit its committed
    // change before advancing to the next range.
    next:
      !raw && index < end
        ? end
        : current + 1 < count
          ? target(current + 1)
          : undefined,
  };
}

function scalar(value: unknown) {
  return (
    value === null ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "string"
  );
}

// Only describe a slot when exactly one observed scalar changed in place.
// Leave complex or partial values to the existing inspector.
export function assignment(step: TraceStep) {
  const change = step.changes[0];
  if (
    step.partial ||
    step.event.kind !== "line" ||
    step.changes.length !== 1 ||
    !change?.before ||
    !change.after
  )
    return;
  const before = change.before.value,
    after = change.after.value;
  const describe = (name: string, prior: unknown, next: unknown) => {
    const from = JSON.stringify(prior),
      to = JSON.stringify(next);
    if (from.length <= 24 && to.length <= 24 && name.length <= 32)
      return { name, from, to };
  };
  if (change.kind === "assign" && scalar(before) && scalar(after))
    return describe(change.name, before, after);
  if (
    change.kind !== "mutate" ||
    !container(before) ||
    !container(after) ||
    before.more ||
    after.more ||
    before.$id !== after.$id ||
    before.kind !== after.kind ||
    !["array", "list"].includes(before.kind)
  )
    return;
  const keys = Object.keys(before.fields);
  if (keys.length !== Object.keys(after.fields).length) return;
  let result;
  for (const key of keys) {
    const from = before.fields[key],
      to = after.fields[key];
    if (!/^\d+$/.test(key) || !scalar(from) || !scalar(to)) return;
    if (Object.is(from, to)) continue;
    if (result) return;
    result = describe(change.name + "[" + key + "]", from, to);
    if (!result) return;
  }
  return result;
}
