import type { Scene } from "./manifest";
import { makeTrace } from "./scene/traces";
import { depthFirst, sortVariant } from "./variants";

const support = [
  `function swap(a, i, j) {
  const temp = a[i]
  a[i] = a[j]
  a[j] = temp
}
return function run(values) {
  quickSort(values, 0, values.length - 1)
  return values
}`,
  "return invert",
  `function path(prev, goal) {
  const result = []
  for (let cell = goal; cell !== undefined; cell = prev.get(cell)) result.push(cell)
  return result.reverse()
}
function open(cell) {
  const width = grid[0].length
  return [cell + 1, cell + width, cell - 1, cell - width].filter(next =>
    next >= 0 && next < width * grid.length &&
    Math.abs(next % width - cell % width) + Math.abs(Math.floor(next / width) - Math.floor(cell / width)) === 1 &&
    grid[Math.floor(next / width)][next % width] === 0)
}
let grid
return function run(maze) {
  grid = maze
  if (!maze.length || !maze[0].length || maze[0][0] || maze[maze.length - 1][maze[0].length - 1]) return []
  return bfs(0, maze.length * maze[0].length - 1)
}`,
] as const;

export function recording(scene: Scene) {
  const base = makeTrace(scene.mode, 43);
  const trace =
    scene.mode === 0
      ? sortVariant(base, scene.id, scene.name)
      : scene.id === "maze-dfs-v1"
        ? depthFirst(base)
        : base;
  let runner = support[scene.mode] as string;
  if (scene.mode === 0 && scene.id !== "sort-v1")
    runner = runner.replace(
      "quickSort(values, 0, values.length - 1)",
      scene.id.split("-")[0] + "Sort(values)",
    );
  if (scene.id === "maze-dfs-v1")
    runner = runner.replace("return bfs(", "return dfs(");
  const src = trace.src + "\n\n" + runner;
  // The runner returns the sorted array after the final recursive call unwinds.
  if (scene.mode === 0) {
    const finish = trace.steps.at(-1)!;
    finish.line =
      src.split("\n").findIndex((row) => row.trim() === "return values") + 1;
    const update = finish.updates?.at(-1);
    if (update) update.line = finish.line;
  }
  return { ...trace, src };
}

export function fixture(scene: Scene) {
  const { aux, steps, src } = recording(scene);
  if (scene.mode === 2) {
    const { walls, n, path } = aux;
    if (!walls || !n || !path) throw new Error("Missing maze fixture");
    const grid = Array.from({ length: n }, (_, index) =>
      walls.slice(index * n, index * n + n).map(Number),
    );
    return { src, input: grid, expected: path };
  }
  const input = steps[0]?.a,
    expected = steps.at(-1)?.a;
  if (!input || !expected) throw new Error("Missing sequence fixture");
  return { src, input, expected };
}
