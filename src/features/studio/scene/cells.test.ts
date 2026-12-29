import { expect, it } from "vitest";

import { cellVoice, renderWave } from "./cells";
import { liveCue } from "./liveCue";
import { makeTrace } from "./traces";

it("scores only activated cells and follows the highlighted return path", () => {
  const trace = makeTrace(2, 43);
  for (const step of trace.steps) {
    if (step.done) continue;
    const wave = trace.sounds.find((cue) => cue.t === step.t)?.wave;
    expect(wave?.columns).toBe(trace.aux.n);
    expect(wave?.cells).toEqual(
      step.group ?? [trace.aux.path![trace.aux.max! - step.pathAt!]],
    );
    expect(wave?.cells.every((cell) => !trace.aux.walls![cell])).toBe(true);
  }
});
it("assigns each cell a stable voice with stereo placement by column", () => {
  const voices = Array.from({ length: 225 }, (_, index) =>
    cellVoice(index, 15),
  );
  expect(new Set(voices.map((voice) => JSON.stringify(voice))).size).toBe(225);
  expect(voices[0]?.pan).toBeLessThan(0);
  expect(voices[14]?.pan).toBeGreaterThan(0);
  expect(voices[15]?.frequency).not.toBe(voices[0]?.frequency);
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
    [1, 1],
  ].map(([column, row], index) => ({
    x: column!,
    y: 0,
    z: row!,
    size: 1,
    level: 0,
    value: "0",
    id: String(index),
  }));
  expect(
    liveCue({ kind: "matrix", width: 2, height: 2, marks, edges: [] }, "2")
      ?.wave,
  ).toEqual({ columns: 2, cells: [3] });
});
