import { expect, it } from "vitest";

import { scenes } from "./manifest";
import { fixture, recording } from "./recording";

it("compares the same inputs and applies every recorded swap in order", () => {
  const original = fixture(scenes[0]);
  for (const scene of scenes.filter((item) => item.mode === 0)) {
    expect(fixture(scene).input).toEqual(original.input);
    const { steps } = recording(scene);
    const values = [...steps[0]!.a!];
    for (const step of steps.slice(0, -1)) {
      const left = step.i!,
        right = step.j!;
      expect(step.a).toEqual(values);
      [values[left], values[right]] = [values[right]!, values[left]!];
    }
    expect(values).toEqual(original.expected);
    expect(steps.at(-1)?.stats[1]).toBe(steps.length - 1);
  }
});
it("compares valid DFS and BFS routes through identical walls", () => {
  const bfs = recording(scenes[2]);
  const dfs = recording(scenes.find((scene) => scene.id === "maze-dfs-v1")!);
  expect(dfs.aux.walls).toEqual(bfs.aux.walls);
  expect(dfs.aux.max).toBeGreaterThan(bfs.aux.max!);
  const path = dfs.aux.path!,
    width = dfs.aux.n!;
  expect(path[0]).toBe(0);
  expect(path.at(-1)).toBe(width * width - 1);
  for (const [index, cell] of path.entries()) {
    expect(dfs.aux.walls![cell]).toBe(false);
    if (index) {
      const before = path[index - 1]!;
      expect(
        Math.abs((cell % width) - (before % width)) +
          Math.abs(Math.floor(cell / width) - Math.floor(before / width)),
      ).toBe(1);
    }
  }
  const visits = dfs.steps.flatMap((step) => step.group ?? []);
  expect(new Set(visits).size).toBe(dfs.steps.at(-1)!.stats[0]);
});

it("shows the queue or stack in the order that subsequent maze visits will consume it", () => {
  const bfs = recording(scenes[2]);
  const dfs = recording(scenes.find((scene) => scene.id === "maze-dfs-v1")!);
  for (const trace of [bfs, dfs]) {
    const seen = new Set<number>();
    const visits = trace.steps.filter((step) => step.group);
    for (const [index, step] of visits.entries()) {
      for (const cell of step.group!) seen.add(cell);
      const pending = step.pending!;
      expect(new Set(pending).size).toBe(pending.length);
      expect(
        pending.every((cell) => !seen.has(cell) && !trace.aux.walls![cell]),
      ).toBe(true);
      if (trace === dfs) expect(pending).toHaveLength(step.stats[1]);
      const next = visits[index + 1]?.group;
      if (next) expect(pending.slice(0, next.length)).toEqual(next);
    }
  }
});
