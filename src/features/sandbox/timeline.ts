import { checkpoints } from "./checkpoints";
import type { Observation } from "./protocol";
import {
  replay,
  type TraceBinding,
  type TraceChange,
  type TraceFrame,
} from "./replay";
import { container, inspect } from "./watch";

export type Pin = Pick<TraceBinding, "id" | "name"> & { frame: number };
export type Cursor = {
  index: number;
  from?: number;
  direction: "forward" | "back" | "seek";
};

export function affects(change: TraceChange, id: string) {
  return change.id === id || !!change.aliases?.includes(id);
}

export function timeline(events: readonly Observation[]) {
  const steps = replay(events);
  const writes = new Map<string, number[]>();
  const entries = new Map<number, TraceFrame>();
  const out: (number | undefined)[] = [];
  const over: (number | undefined)[] = [];
  let start = -1;
  let first = -1;
  for (const [index, step] of steps.entries()) {
    const active = step.frames.at(-1);
    if (active && step.event.phase === "enter") entries.set(active.id, active);
    for (const change of step.changes) {
      if (change.kind === "unavailable") continue;
      if (first < 0 && step.event.line) first = index;
      if (start < 0 && change.before && change.after && step.event.line)
        start = index;
      for (const binding of [change.id, ...(change.aliases ?? [])]) {
        const list = writes.get(binding) ?? [];
        list.push(index);
        writes.set(binding, list);
      }
    }
  }
  // An exit is usable only if the matching invocation closes before a gap.
  // Never skip an incomplete branch when stepping over or out.
  const exits = new Map<number, number>();
  const resumed = new Map<number, number>();
  for (let index = steps.length - 1; index >= 0; index--) {
    const step = steps[index]!;
    const current = step.frames.at(-1);
    if (!current || step.event.kind === "gap") {
      exits.clear();
      resumed.clear();
      continue;
    }
    const next = steps[index + 1];
    const complete =
      step.event.phase === "return" || step.event.phase === "unwind";
    if (complete) {
      const parent = step.frames.at(-2);
      // Two calls in one expression can be consecutive. The next event
      // may still be a sibling, with no observed caller state between them.
      const target = parent && resumed.get(parent.id);
      if (target !== undefined) exits.set(current.id, target);
    }
    if (step.event.phase) resumed.set(current.id, index);
    out[index] = exits.get(current.id);
    if (!next || next.event.kind === "gap") continue;
    if (complete) {
      over[index] = out[index];
      continue;
    }
    const child = next.frames.at(-1);
    over[index] =
      next.event.phase === "enter" &&
      child &&
      next.frames.at(-2)?.id === current.id
        ? exits.get(child.id)
        : index + 1;
  }
  return {
    steps,
    checkpoints: checkpoints(steps),
    writes,
    entries,
    out,
    over,
    firstBinding: Math.max(0, first),
    start: start < 0 ? Math.max(0, first) : start,
  };
}

export type Timeline = ReturnType<typeof timeline>;

export function atWrite(indices: readonly number[] = [], index: number) {
  let low = 0,
    high = indices.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (indices[middle]! <= index) low = middle + 1;
    else high = middle;
  }
  const last = indices[low - 1];
  return {
    previous: last === index ? indices[low - 2] : last,
    next: indices[low],
    last,
  };
}

export function inspected(
  trace: Timeline,
  cursor: Cursor,
  pin?: Pin,
  caller?: number,
) {
  const step = trace.steps[cursor.index];
  const active = step?.frames.at(-1);
  const viewed = step?.frames.find((frame) => frame.id === caller) ?? active;
  const from = trace.steps[cursor.from ?? cursor.index - 1];
  const backward =
    cursor.direction === "back" &&
    cursor.from !== undefined &&
    (cursor.from === cursor.index + 1 ||
      trace.checkpoints.group[cursor.from] ===
        trace.checkpoints.group[cursor.index]! + 1);
  const changes = (backward ? from : step)?.changes ?? [];
  const lines = viewed === active ? step?.event.line : viewed?.line;
  const pinned =
    pin &&
    step?.frames
      .find((frame) => frame.id === pin.frame)
      ?.locals.find((local) => local.id === pin.id);
  const locals = viewed?.locals ?? [];
  const byRecent = locals
    .map((local) => ({
      local,
      last: atWrite(trace.writes.get(local.id), cursor.index).last ?? -1,
      priority:
        local === pinned
          ? 0
          : changes.some((change) => affects(change, local.id))
            ? 1
            : 2,
    }))
    .sort(
      (left, right) => left.priority - right.priority || right.last - left.last,
    )
    .map((item) => item.local);
  const scene = byRecent.find((local) => container(local.value)) ?? byRecent[0];
  const highlight =
    step?.event.kind === "highlight" ? inspect(step.event.value) : [];
  const items = highlight.find((item) => item.name === "items");
  const mark = highlight.find((item) => item.name === "index")?.value;
  const selected = pin ? pinned : items ? { ...items, id: "highlight" } : scene;
  const previous =
    selected &&
    from?.frames
      .find((frame) => frame.id === (pin?.frame ?? viewed?.id))
      ?.locals.find((item) => item.id === selected.id)?.value;
  return {
    step,
    active,
    viewed,
    locals: byRecent,
    changes,
    backward,
    lines,
    pinned,
    selected,
    previous,
    highlight,
    mark: items && typeof mark === "number" ? String(mark) : undefined,
  };
}

export function short(text: string, max = 48) {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

export function callLabel(entry: TraceFrame | undefined) {
  return entry?.locals
    .map((local) => local.name + "=" + short(local.text, 14))
    .join(", ");
}
