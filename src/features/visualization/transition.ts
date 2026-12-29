import type { Snapshot } from "#/features/studio/liveSnapshot";
import type { Pose } from "#/features/studio/scene/camera";

type Mark = Snapshot["marks"][number];
type Edge = Snapshot["edges"][number];

export type Transition = {
  source: number;
  before: Snapshot;
  added: string[];
  removed: string[];
  writes: string[];
  exchange?: [string, string];
  connected: Edge[];
  detached: Edge[];
  active: string;
};

const key = (edge: Edge) =>
  JSON.stringify([edge.from, edge.to, edge.label, edge.directed]);
const token = (mark: Mark) => mark.token ?? mark.value;

// Compare only the same object on a confirmed step. Never infer a route from
// consecutive highlights, or a swap from duplicated or partially known values.
export function transition(
  before: Snapshot | null | undefined,
  after: Snapshot | null | undefined,
  source: number,
): Transition | null {
  if (
    !before ||
    !after ||
    before.objectId === undefined ||
    before.objectId !== after.objectId ||
    (before.kind !== after.kind && before.marks.length && after.marks.length)
  )
    return null;
  const old = new Map(before.marks.map((mark) => [mark.id, mark]));
  const next = new Map(after.marks.map((mark) => [mark.id, mark]));
  const added: string[] = [];
  const writes: string[] = [];
  const removed = [...old.keys()].filter((id) => !next.has(id));
  for (const [id, mark] of next) {
    const from = old.get(id);
    if (!from) added.push(id);
    else if (token(mark) !== token(from)) writes.push(id);
  }
  const oldEdges = new Set(before.edges.map(key));
  const nextEdges = new Set(after.edges.map(key));
  const connected = after.edges.filter((edge) => !oldEdges.has(key(edge)));
  const detached = before.edges.filter((edge) => !nextEdges.has(key(edge)));
  const active =
    connected[0]?.from ??
    detached[0]?.from ??
    writes[0] ??
    added[0] ??
    removed[0];
  if (active === undefined) return null;
  const result: Transition = {
    source,
    before,
    added,
    removed,
    writes,
    connected,
    detached,
    active,
  };
  const [first, second] = writes;
  if (
    after.kind === "array" &&
    !added.length &&
    !removed.length &&
    writes.length === 2 &&
    first &&
    second &&
    token(old.get(first)!) === token(next.get(second)!) &&
    token(old.get(second)!) === token(next.get(first)!)
  ) {
    result.exchange = [first, second];
  }
  return result;
}

// Sample entry and exit from the same world pose in either direction.
export function sampleMark(
  from: Mark | undefined,
  to: Mark | undefined,
  fraction: number,
): Mark {
  const mark = to ?? from!;
  if (!from || !to) {
    const amount = to ? fraction : 1 - fraction;
    return {
      ...mark,
      size: mark.size * amount,
      y: mark.y + 1.15 * (1 - amount),
    };
  }
  const mix = (left: number, right: number) => left + (right - left) * fraction;
  return {
    ...mark,
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    z: mix(from.z, to.z),
    size: mix(from.size, to.size),
    level: mix(from.level, to.level),
  };
}
export type ObservationView = {
  cursor: number;
  change: Transition | null;
  scrub: boolean;
  azimuth: { current: number; saved?: Pose };
};

export function sampleScene(
  current: Snapshot,
  change: Transition,
  fraction: number,
) {
  if (fraction >= 1) return current;
  if (fraction <= 0) return change.before;
  const { before, exchange } = change;
  const prior = new Map(before.marks.map((mark) => [mark.id, mark]));
  const marks = current.marks.map((mark) => {
    const partner =
      exchange?.[0] === mark.id
        ? exchange[1]
        : exchange?.[1] === mark.id
          ? exchange[0]
          : undefined;
    const sampled = sampleMark(prior.get(partner ?? mark.id), mark, fraction);
    if (partner)
      sampled.z +=
        Math.sin(Math.PI * fraction) * (mark.id === exchange?.[0] ? 0.7 : -0.7);
    if (!prior.has(mark.id) && current.linear) sampled.y = mark.y * fraction;
    return sampled;
  });
  for (const id of change.removed) {
    const from = prior.get(id)!;
    const sampled = sampleMark(from, undefined, fraction);
    if (before.linear) sampled.y = from.y * (1 - fraction);
    marks.push(sampled);
  }
  return {
    ...(!current.marks.length ? before : current),
    marks,
    edges: fraction < 0.5 ? before.edges : current.edges,
  };
}
