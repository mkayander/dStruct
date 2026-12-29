import type { Snapshot } from "../liveSnapshot";
import type { Cue } from "./traces";

export function liveCue(snapshot: Snapshot, active: string): Cue | null {
  const { marks, kind } = snapshot;
  const index = marks.findIndex((mark) => mark.id === active);
  const mark = marks[index];
  if (!mark) return null;
  const values = marks
    .map((item) => (item.value.trim() ? Number(item.value) : NaN))
    .filter(Number.isFinite);
  const low = Math.min(...values),
    high = Math.max(...values);
  const value = Number(mark.value);
  const numeric = mark.value.trim() && Number.isFinite(value);
  // Scale first so opposite-sign extremes cannot overflow the range.
  const scale = Math.max(Math.abs(low), Math.abs(high));
  const level =
    numeric && high > low
      ? (value / scale - low / scale) / (high / scale - low / scale)
      : 0.5;
  return {
    t: 0,
    kind: kind === "matrix" ? "tile" : kind === "array" ? "tick" : "node",
    v: level,
    x: Math.max(-1, Math.min(1, (mark.x * 2) / snapshot.width)),
  };
}
