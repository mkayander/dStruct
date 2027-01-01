import { expect, it } from "vitest";

import { graphCode } from "./graphCode";
import { scenes } from "./manifest";
import { recording } from "./recording";
import { findRoute } from "./routes";
import { pythonStep } from "./starters";

it("tracks Python swaps, visits, route reconstruction and returns for every example", () => {
  for (const scene of scenes) {
    for (const operation of recording(scene).steps) {
      const { source, line } = pythonStep(scene, operation);
      const statement = source.split("\n")[line - 1]?.trim();
      expect(statement).toBeTruthy();
      if (operation.done) expect(statement).toMatch(/^return /);
      else if (scene.mode === 0)
        expect(statement).toMatch(/^values\[.+ = values\[/);
      else if (operation.pathAt !== undefined)
        expect(statement).toBe("cell = prev[cell]");
    }
  }
});

it("tracks graph discovery, relaxation and recursive return in both languages", () => {
  for (const method of ["DFS", "BFS", "Dijkstra"] as const) {
    for (const moment of findRoute(method).moments) {
      for (const python of [false, true]) {
        const { source, line } = graphCode(method, moment, python);
        const row = source.split("\n")[line - 1];
        expect(row?.trim()).toBeTruthy();
        if (moment.note.includes(" → "))
          expect(row).toContain(python ? "dist[other]" : "dist.set(other");
        if (moment.note.startsWith("Return"))
          expect(row).toContain("visit(other)");
        if (moment.note.startsWith("Queue"))
          expect(row).toContain(python ? "frontier.append" : "frontier.push");
      }
    }
  }
});

it("records immutable quicksort call boundaries and every pointer write before the next swap", () => {
  const trace = recording(scenes[0]);
  const rows = trace.src.split("\n");
  const python = pythonStep(scenes[0], trace.steps[0]!).source.split("\n");
  const writes = trace.steps.flatMap((item) => item.updates!);
  expect(writes[0]!.values).toEqual({ lo: 0, hi: 59 });
  expect(writes.at(-1)!.frame).toEqual([]);
  expect(trace.steps[1]!.updates!.at(-1)!.frame).toEqual([
    [0, 59],
    [1, 59],
  ]);
  for (const [index, write] of writes.entries()) {
    if (write.frame.length)
      expect(write.frame.at(-1)).toEqual([write.values.lo, write.values.hi]);
    const previous = writes[index - 1];
    if (write.line === 6 || write.line === 10) {
      expect(write.values.i).toBe(Number(previous!.values.i) + 1);
      expect(rows[write.line - 1]).toContain("i++");
      expect(python[write.python - 1]).toContain("i += 1");
    }
    if (write.line === 7 || write.line === 11) {
      expect(write.values.j).toBe(Number(previous!.values.j) - 1);
      expect(rows[write.line - 1]).toContain("j--");
      expect(python[write.python - 1]).toContain("j -= 1");
    }
  }
  for (const item of trace.steps.slice(0, -1)) {
    expect(item.updates!.at(-1)!.values).toMatchObject({
      i: item.i,
      j: item.j,
    });
  }
});

it("keeps suspended caller arguments, locals and language-specific return sites", () => {
  const trace = recording(scenes[0]);
  for (const step of trace.steps) {
    for (const update of step.updates!) {
      const callers = update.callers ?? [];
      expect(callers).toHaveLength(Math.max(0, update.frame.length - 1));
      for (const [depth, call] of callers.entries()) {
        const { lo, hi, i, j } = call.values;
        expect(update.frame[depth]).toEqual([lo, hi]);
        expect(update.frame[depth + 1]).toEqual(
          call.line === 14 ? [lo, j] : [i, hi],
        );
        expect(call.python).toBe(call.line === 14 ? 17 : 18);
      }
    }
  }
});

it("returns the sorted array in the runner after the final swap", () => {
  for (const scene of scenes.filter((item) => item.mode === 0)) {
    const trace = recording(scene);
    const last = trace.steps.at(-1)!;
    expect(trace.src.split("\n")[last.line - 1]?.trim()).toBe("return values");
    if (last.updates) expect(last.updates.at(-1)?.line).toBe(last.line);
    expect(last.a).toEqual(
      trace.steps[0]!.a!.slice().sort((left, right) => left - right),
    );
  }
});

it("checks the goal before reconstructing the path instead of queuing an unseen cell", () => {
  const scene = scenes[2];
  const trace = recording(scene);
  const arrival = trace.steps.find((step) =>
    step.group?.includes(trace.aux.goal!),
  )!;
  expect(arrival.pending).toEqual([]);
  expect(trace.src.split("\n")[arrival.line - 1]).toContain(
    "if (cell === goal)",
  );
  const { source, line } = pythonStep(scene, arrival);
  expect(source.split("\n")[line - 1]).toContain("if cell == goal:");
});
