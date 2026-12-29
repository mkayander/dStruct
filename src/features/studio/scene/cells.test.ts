import { expect, it } from "vitest";

import { depthFirst } from "../variants";
import { cellVoice, renderWave } from "./cells";
import { liveCue } from "./liveCue";
import { makeTrace } from "./traces";

it.each(["BFS", "DFS"])(
  "%s scores only activated cells and follows the highlighted return path",
  (method) => {
    const base = makeTrace(2, 43);
    const trace = method === "DFS" ? depthFirst(base) : base;
    for (const step of trace.steps) {
      if (step.done) continue;
      const wave = trace.sounds.find((cue) => cue.t === step.t)?.wave;
      expect(wave?.columns).toBe(trace.aux.n);
      expect(wave?.rows).toBe(trace.aux.n);
      expect(wave?.cells).toEqual(
        step.group ?? [trace.aux.path![trace.aux.max! - step.pathAt!]],
      );
      expect(wave?.cells.every((cell) => !trace.aux.walls![cell])).toBe(true);
    }
  },
);

it.each([
  [15, 15],
  [24, 3],
  [2, 17],
  [1, 15],
  [15, 1],
  [1, 1],
])(
  "gives each cell a unique pitch rising right and down on a %i × %i grid",
  (columns, rows) => {
    const pitches = Array.from(
      { length: columns * rows },
      (_, cell) => cellVoice(cell, columns, rows).frequency,
    );
    expect(new Set(pitches).size).toBe(pitches.length);
    expect(pitches[0]).toBeCloseTo(196);
    if (pitches.length > 1) expect(pitches.at(-1)).toBeCloseTo(1568);
    for (const [cell, pitch] of pitches.entries()) {
      if (cell % columns) expect(pitch).toBeGreaterThan(pitches[cell - 1]!);
      if (cell >= columns)
        expect(pitch).toBeGreaterThan(pitches[cell - columns]!);
    }
  },
);

it("keeps a full diagonal within half a semitone while panning it across the field", () => {
  const voices = Array.from({ length: 15 }, (_, column) =>
    cellVoice((14 - column) * 15 + column, 15),
  );
  const low = voices[0]!,
    high = voices.at(-1)!;
  expect(low.pan).toBeLessThan(0);
  expect(high.pan).toBeGreaterThan(0);
  expect(high.frequency).toBeGreaterThan(low.frequency);
  expect(12 * Math.log2(high.frequency / low.frequency)).toBeLessThan(0.5);
});

it("renders every BFS wave as one bounded stereo cue", () => {
  const trace = makeTrace(2, 43);
  let peak = 0;
  for (const { wave } of trace.sounds) {
    if (!wave) continue;
    for (const channel of renderWave(48000, wave)) {
      expect(channel.length).toBeLessThan(9600);
      for (const sample of channel) peak = Math.max(peak, Math.abs(sample));
    }
  }
  expect(peak).toBeGreaterThan(0.05);
  expect(peak).toBeLessThan(0.7);
});

it("maps live matrix marks by row and column even for ragged rows", () => {
  const marks = [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ].map(([column, row], index) => ({
    x: column!,
    y: 0,
    z: row!,
    size: 1,
    level: 0,
    value: "0",
    id: String(index),
  }));
  const wave = liveCue(
    { kind: "matrix", width: 2, height: 3, marks, edges: [] },
    "3",
  )!.wave!;
  expect(wave).toEqual({ columns: 2, rows: 3, cells: [5] });

  // Verify the actual rendered pitch, including the row count passed to the mixer.
  const [channel] = renderWave(48000, wave);
  let cycles = 0;
  for (let i = 1; i < channel.length; i++) {
    if (channel[i - 1]! < 0 && channel[i]! >= 0) cycles++;
  }
  expect(cycles).toBe(Math.floor((1568 * channel.length) / 48000));
});

it("tracks camera rotation without changing tone or hard-panning either channel", () => {
  const front = cellVoice(0, 15, 15, -0.65);
  const back = cellVoice(0, 15, 15, Math.PI - 0.65);
  expect(front.pan).toBeCloseTo(-0.7);
  expect(back.pan).toBeCloseTo(0.7);
  expect(front.frequency).toBe(back.frequency);
  expect(cellVoice(112, 15, 15, 2).pan).toBeCloseTo(0);
  expect(cellVoice(14, 15, 15, Math.PI / 4).pan).toBeCloseTo(0.7);
  expect(cellVoice(0, 1, 1).pan).toBe(0);
});
