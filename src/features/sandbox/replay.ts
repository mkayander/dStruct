import type { Observation } from "./protocol";
import { container, display, type RecordValue, unpack } from "./watch";

export type TraceBinding = {
  id: string;
  name: string;
  value: unknown;
  text: string;
};
export type TraceChange = {
  id: string;
  name: string;
  kind: "create" | "assign" | "mutate" | "delete" | "unavailable";
  before?: TraceBinding;
  after?: TraceBinding;
  aliases?: string[];
};
export type TraceFrame = {
  id: number;
  scope: string;
  line: number;
  locals: TraceBinding[];
};
export type TraceStep = {
  event: Observation;
  frames: TraceFrame[];
  changes: TraceChange[];
  partial: boolean;
};

function unavailable(value: unknown, depth = 0, seen?: Set<number>): boolean {
  if (depth > 6) return true;
  if (container(value)) {
    // Refreshed roots contain concrete objects at their first occurrence.
    // Backlinks are valid, but unresolved IDs cannot prove a mutation.
    const ids = seen ?? new Set<number>();
    ids.add(value.$id);
    return (
      value.more ||
      Object.values(value.fields).some((child) =>
        unavailable(child, depth + 1, ids),
      )
    );
  }
  return (
    !!value &&
    typeof value === "object" &&
    ("$cut" in value ||
      "$accessor" in value ||
      ("$ref" in value &&
        (typeof value.$ref !== "number" || !seen?.has(value.$ref))))
  );
}

function collect(
  value: unknown,
  objects: Map<number, RecordValue>,
  depth = 0,
): boolean {
  if (depth > 6) return false;
  if (!container(value))
    return (
      !unavailable(value) ||
      (!!value &&
        typeof value === "object" &&
        "$ref" in value &&
        typeof value.$ref === "number" &&
        objects.has(value.$ref))
    );
  objects.set(value.$id, value);
  let complete = !value.more;
  for (const child of Object.values(value.fields)) {
    if (!collect(child, objects, depth + 1)) complete = false;
  }
  return complete;
}

// The first appearance of a shared object may move between bindings when
// entering a helper. Resolve each root consistently, keeping repeated links
// as references. A change of traversal order is not a mutation.
function refresh(
  raw: unknown,
  objects: Map<number, RecordValue>,
  seen = new Set<number>(),
  depth = 0,
): unknown {
  if (depth > 6) return { $cut: true };
  let value: unknown = raw;
  if (container(raw)) value = objects.get(raw.$id) ?? raw;
  else if (
    raw &&
    typeof raw === "object" &&
    "$ref" in raw &&
    typeof raw.$ref === "number"
  )
    value = objects.get(raw.$ref) ?? raw;
  if (!container(value)) return value;
  if (seen.has(value.$id)) return { $ref: value.$id };
  seen.add(value.$id);
  let fields: Record<string, unknown> | undefined;
  for (const [name, item] of Object.entries(value.fields)) {
    const next = refresh(item, objects, seen, depth + 1);
    if (item !== next) {
      fields ??= { ...value.fields };
      fields[name] = next;
    }
  }
  return fields ? { ...value, fields } : value;
}

// A bounded trace has at most 256 immutable cursors. Index them once so
// backward, seek and forward all read the same changes and shared objects.
export function replay(events: readonly Observation[]): TraceStep[] {
  const history = new Map<string, TraceBinding>();
  let frames: TraceFrame[] = [];
  let partial = false;
  const unknown = new Set<string>();
  return events.slice(0, 256).map((event) => {
    const changes: TraceChange[] = [];
    const step = () => ({ event, frames, changes, partial });
    if (event.kind === "gap") {
      history.clear();
      frames = [];
      partial = true;
      return step();
    }
    const id = event.frame;
    if (!id || !event.phase) {
      if (event.kind !== "highlight" && event.kind !== "output") partial = true;
      return step();
    }
    const parent = frames.at(-1);
    if (event.phase === "enter") {
      if (event.parent !== parent?.id) {
        partial = true;
        frames = [];
        history.clear();
      } else if (parent && event.callLine) {
        frames = [...frames.slice(0, -1), { ...parent, line: event.callLine }];
      }
      frames = [
        ...frames,
        { id, scope: event.scope, line: event.line, locals: [] },
      ];
    }
    const active = frames.at(-1);
    if (!active || active.id !== id) {
      partial = true;
      history.clear();
      frames = [];
      return step();
    }
    frames = [...frames.slice(0, -1), { ...active, line: event.line }];
    function finish() {
      const completed = step();
      if (event.phase === "return" || event.phase === "unwind")
        frames = frames.slice(0, -1);
      return completed;
    }
    const preview =
      event.phase === "after" || event.phase === "enter"
        ? event.value
        : event.locals;
    if (preview === undefined) return finish();

    const root = unpack(preview);
    if (!container(root)) {
      partial = true;
      frames = [
        ...frames.slice(0, -1),
        { ...active, line: event.line, locals: [] },
      ];
      for (const binding of history.keys()) unknown.add(binding);
      history.clear();
      return finish();
    }
    const objects = new Map<number, RecordValue>();
    if (!collect(root, objects)) partial = true;
    const locals: TraceBinding[] = [];
    const mutated = new Set<number>();
    for (const [name, raw] of Object.entries(root.fields).slice(0, 16)) {
      const bindingId = event.bindings?.[name];
      const key = typeof bindingId === "string" ? bindingId : id + ":" + name;
      const wasUnknown = unknown.delete(key);
      const before = wasUnknown ? undefined : history.get(key);
      const value = refresh(raw, objects);
      if (before && JSON.stringify(before.value) === JSON.stringify(value)) {
        locals.push(before);
        continue;
      }
      const after = { id: key, name, value, text: display(value) };
      locals.push(after);
      const sameObject =
        container(value) &&
        container(before?.value) &&
        value.$id === before.value.$id;
      if (!sameObject || !container(value) || !mutated.has(value.$id)) {
        const kind =
          wasUnknown || unavailable(value) || unavailable(before?.value)
            ? "unavailable"
            : !before
              ? "create"
              : sameObject
                ? "mutate"
                : "assign";
        changes.push({ id: key, name, kind, before, after });
      }
      if (sameObject && container(value)) mutated.add(value.$id);
      history.set(key, after);
    }
    if (root.more) {
      for (const prior of active.locals)
        if (!locals.some((local) => local.id === prior.id))
          unknown.add(prior.id);
    }
    for (const name of event.removed ?? []) {
      const before = active.locals.find((item) => item.name === name);
      if (before && history.delete(before.id))
        changes.push({ id: before.id, name, kind: "delete", before });
    }
    frames = frames.slice(0, -1).map((caller) => {
      let updated = false;
      const bindings = caller.locals.map((prior) => {
        const known = history.get(prior.id) ?? prior;
        const value = refresh(known.value, objects);
        if (
          value === known.value ||
          JSON.stringify(known.value) === JSON.stringify(value)
        ) {
          updated ||= known !== prior;
          return known;
        }
        updated = true;
        const next = { ...known, value, text: display(value) };
        history.set(prior.id, next);
        return next;
      });
      return updated ? { ...caller, locals: bindings } : caller;
    });
    frames.push({ ...active, line: event.line, locals });
    // One change per object. A watch on any live alias, including a
    // suspended caller's argument, navigates to this same position.
    for (const change of changes) {
      const object = change.after?.value;
      if (change.kind !== "mutate" || !container(object)) continue;
      const aliases = new Set<string>();
      for (const frame of frames)
        for (const local of frame.locals)
          if (
            local.id !== change.id &&
            container(local.value) &&
            local.value.$id === object.$id
          )
            aliases.add(local.id);
      if (aliases.size) change.aliases = [...aliases];
    }
    return finish();
  });
}
