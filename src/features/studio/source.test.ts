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
