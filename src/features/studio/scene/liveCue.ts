import type { Snapshot } from "../liveSnapshot";
import type { Cue } from "./traces";

export function liveCue(
  snapshot: Snapshot,
  active: string,
  azimuth = 0,
): Cue | null {
  const { marks, kind } = snapshot;
  const index = marks.findIndex((mark) => mark.id === active);
  const mark = marks[index];
  if (!mark) return null;
  if (kind === "matrix") {
    const left = Math.min(...marks.map((item) => item.x));
    const top = Math.min(...marks.map((item) => item.z));
    const columns =
      Math.round(Math.max(...marks.map((item) => item.x)) - left) + 1;
    const rows = Math.round(Math.max(...marks.map((item) => item.z)) - top) + 1;
    const cell = Math.round(mark.z - top) * columns + Math.round(mark.x - left);
    return {
      t: 0,
      kind: "cells",
      x: 0,
      v: 0,
      wave: { columns, rows, cells: [cell] },
    };
  }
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
    kind: kind === "array" ? "tick" : "node",
    v: snapshot.network ? mark.level : level,
    x: Math.max(
      -1,
      Math.min(
        1,
        ((mark.x * Math.cos(azimuth) - mark.z * Math.sin(azimuth)) * 2) /
          snapshot.width,
      ),
    ),
  };
}
