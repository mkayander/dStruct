import type { Scene } from "./manifest";
import { makeTrace } from "./scene/traces";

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
  const trace = makeTrace(scene.mode, 43);
  return { ...trace, src: trace.src + "\n\n" + support[scene.mode] };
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
