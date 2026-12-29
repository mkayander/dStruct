import type { Snapshot } from "../liveSnapshot";
import {
  aqua,
  blend,
  type createArt,
  hot,
  pearl,
  spectrum,
  V as vector,
} from "./art";

type Art = ReturnType<typeof createArt>;
type Point = ReturnType<typeof vector>;
type Station = Snapshot["marks"][number];
type SearchState = NonNullable<Snapshot["network"]>;

function stationColor(mark: Station, state: SearchState, focus?: string) {
  if (state.path.includes(mark.id) || mark.id === focus) return hot;
  if (state.visited.includes(mark.id)) return aqua;
  if (state.frontier.includes(mark.id)) return pearl;
  return spectrum(mark.level);
}

function orbit(
  art: Art,
  center: Point,
  radius: number,
  tone: number[],
  time: number,
  strength: number,
) {
  const point = vector();
  const previous = vector();
  for (let i = 0; i <= 64; i++) {
    const angle = time + (i * Math.PI) / 32;
    point.set(
      center.x + radius * Math.cos(angle),
      center.y,
      center.z + radius * Math.sin(angle),
    );
    if (i) art.line(previous, point, tone, strength * (0.32 + (i % 32) / 44));
    if (i === 32 || i === 64) {
      art.light(point.x, point.y, point.z, 0.19, tone, 1.6 * strength, 1);
      art.light(point.x, point.y, point.z, 0.86, tone, 0.74 * strength);
    }
    previous.copy(point);
  }
}

function beacon(
  art: Art,
  point: Point,
  size: number,
  tone: number[],
  time: number,
  strength: number,
) {
  const base = vector(point.x, 0.04, point.z);
  art.line(point, base, tone, strength * 0.58);
  // A soft column ties each raised beacon to its reflection on the grid.
  for (let i = 0; i < 22; i++) {
    const ratio = i / 22;
    art.light(
      point.x,
      point.y * ratio,
      point.z,
      size * (0.86 - ratio * 0.55),
      tone,
      strength * (0.11 - ratio * 0.07),
    );
  }
  art.light(base.x, base.y, base.z, 2.6, tone, strength * 0.6);
  orbit(art, base, size * 0.66, tone, time * 0.4, strength * 0.35);
  orbit(art, base, size * 0.47, tone, -time, strength * 0.62);
  orbit(
    art,
    point,
    size * (0.79 + Math.sin(time * 2) * 0.036),
    tone,
    time * 1.4,
    strength,
  );
  for (let i = 0; i < 18; i++) {
    const phase = (i / 18 + time * 0.25) % 1;
    const angle = i * 2.4 + time;
    const radius = size * (0.52 + phase * 0.34);
    art.light(
      point.x + Math.cos(angle) * radius,
      point.y + size * (phase - 0.36),
      point.z + Math.sin(angle) * radius,
      0.105,
      tone,
      Math.sin(phase * Math.PI) * strength,
      1,
    );
  }
}

function illuminate(
  art: Art,
  start: Point,
  end: Point,
  tone: number[],
  phase: number,
  intensity: number,
) {
  const head = start.clone().lerp(end, phase);
  art.light(head.x, head.y, head.z, 0.29, pearl, 1.6 * intensity, 1);
  art.light(head.x, head.y, head.z, 1.4, tone, 0.95 * intensity);
  art.light(head.x, head.y, head.z, 0.92, tone, intensity, 2);
}

export function drawNetwork(
  art: Art,
  current: Snapshot,
  previous: Snapshot | undefined,
  focus: string | undefined,
  priorFocus: string | undefined,
  fraction: number,
  time: number,
  labelSize: number,
) {
  const state = current.network!;
  const before = previous?.network ?? state;
  const points = new Map<string, Point>();
  for (const mark of current.marks) {
    const phase = time * 1.4 + mark.level * 10;
    const point = vector(mark.x, mark.y + Math.sin(phase) * 0.055, mark.z);
    points.set(mark.id, point);
    const active =
      Number(focus === mark.id) * fraction +
      Number(priorFocus === mark.id) * (1 - fraction);
    const tone = blend(
      stationColor(mark, before, priorFocus),
      stationColor(mark, state, focus),
      fraction,
    );
    const size = mark.size * (1 + active * 0.09);
    const shine = 0.8 + 0.13 * Math.sin(phase * 1.3) + active * 0.38;
    art.balls.put(
      point.x,
      point.y,
      point.z,
      size,
      size,
      size,
      0,
      tone,
      1,
      active * 0.44,
    );
    art.light(point.x, point.y, point.z, size * 2.6, tone, shine);
    art.light(point.x, point.y, point.z, size * 4.65, tone, shine * 0.3);
    art.light(point.x, 0.04, point.z, 2.25, tone, 0.2);
    const strength =
      mark.id === state.start || mark.id === state.goal ? 1 : active;
    if (strength) beacon(art, point, size, tone, time, strength);
    art.label(
      point.x,
      point.y,
      point.z,
      mark.value,
      Math.max(size, labelSize),
      mark.id,
    );
  }

  const emphasis = (selected: boolean | undefined, path: string[]) =>
    !selected ? 0 : path.length ? 1 : 0.6;
  for (const [index, edge] of current.edges.entries()) {
    const start = points.get(edge.from)!;
    const end = points.get(edge.to)!;
    const old = previous?.edges[index];
    const prior =
      old?.from === edge.from && old.to === edge.to && old.highlighted;
    const amount =
      emphasis(prior, before.path) * (1 - fraction) +
      emphasis(edge.highlighted, state.path) * fraction;
    const color = blend(
      spectrum(0.52 + (start.x + end.x) * 0.045),
      blend(aqua, hot, Math.max(0, (amount - 0.6) * 2.5)),
      Math.min(1, amount * 2),
    );
    const distance = start.distanceTo(end);
    // Bound the light budget even with 24 long roads in a custom map.
    const count = Math.min(96, Math.ceil(distance * 11));
    const sample = vector();
    art.line(start, end, color, 0.76 + amount);
    for (let i = 1; i < count; i++) {
      sample.lerpVectors(start, end, i / count);
      art.light(
        sample.x,
        sample.y,
        sample.z,
        0.51 + amount * 0.16,
        color,
        0.2 + amount * 0.19,
      );
      if (amount > 0)
        art.light(sample.x, sample.y, sample.z, 0.22, color, amount * 0.76);
    }
    const phase = (time * 0.36 + index * 0.618) % 1;
    if (!state.path.length && (amount || index % 3 === 0))
      illuminate(
        art,
        start,
        end,
        color,
        phase,
        (0.28 + amount) * Math.sin(phase * Math.PI),
      );
    if (edge.directed) {
      const direction = end.clone().sub(start).normalize();
      const tip = end
        .clone()
        .addScaledVector(direction, edge.to === state.goal ? -1.02 : -0.84);
      const normal = vector(-direction.y, direction.x, 0).normalize();
      for (const side of [-1, 1]) {
        const wing = tip
          .clone()
          .addScaledVector(direction, -0.32)
          .addScaledVector(normal, 0.22 * side);
        art.line(wing, tip, pearl, 1);
      }
    }
    if (edge.label) {
      const midpoint = start.clone().lerp(end, 0.46);
      const steep = Math.abs(start.x - end.x) < Math.abs(start.y - end.y);
      if (steep) midpoint.x += Math.sign(midpoint.x || 1) * 0.55;
      else midpoint.y += 0.52;
      art.label(
        midpoint.x,
        midpoint.y,
        midpoint.z,
        edge.label,
        labelSize * 0.92,
        edge.from + ":" + edge.to,
      );
    }
  }
  // Once solved, follow the path in traversal order, regardless of which
  // end of an undirected road was written first in the editor.
  if (state.path.length > 1) {
    const phase = (time * 1.65 + 0.55) % (state.path.length - 1);
    const index = Math.floor(phase);
    const start = points.get(state.path[index]!)!;
    const end = points.get(state.path[index + 1]!)!;
    illuminate(art, start, end, hot, phase - index, 2 * fraction);
  }
  if (fraction < 1 && Math.abs(state.step - before.step) === 1) {
    const forward = state.step > before.step;
    const travel = forward ? state.travel : before.travel;
    if (!travel) return;
    const start = points.get(travel.from);
    const end = points.get(travel.to);
    if (start && end)
      illuminate(art, start, end, hot, forward ? fraction : 1 - fraction, 2.5);
  }
}
