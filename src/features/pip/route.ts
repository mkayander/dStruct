import { container } from "../sandbox/values";

export const boards = [
  [6, 14, 15, 16, 18, 20, 21],
  [1, 3, 7, 8, 9, 11, 13, 22],
  [6, 7, 8, 10, 11, 12, 13, 14],
].map((walls) =>
  Array.from({ length: 5 }, (_, row) =>
    Array.from({ length: 5 }, (_, col) =>
      Number(walls.includes(row * 5 + col)),
    ),
  ),
);

export function decode(text: string) {
  const value: unknown = JSON.parse(text);
  if (
    !container(value) ||
    !["list", "array"].includes(value.kind) ||
    value.more !== false
  )
    return null;
  const keys = Object.keys(value.fields);
  return keys.every((key, index) => key === String(index))
    ? Object.values(value.fields)
    : null;
}
function adjacent(first: number, last: number, width: number) {
  return (
    Math.abs((first % width) - (last % width)) +
      Math.abs(Math.floor(first / width) - Math.floor(last / width)) ===
    1
  );
}
export function check(grid: number[][], answer: unknown) {
  const cells = grid.flat(),
    width = grid[0]!.length,
    goal = cells.length - 1;
  const distance = Array<number>(cells.length).fill(-1);
  const queue: number[] = [];
  if (!cells[0]) {
    queue.push(0);
    distance[0] = 0;
  }
  for (const cell of queue) {
    for (const next of [cell - width, cell + width, cell - 1, cell + 1]) {
      if (
        cells[next] === 0 &&
        distance[next] === -1 &&
        adjacent(cell, next, width)
      ) {
        distance[next] = distance[cell]! + 1;
        queue.push(next);
      }
    }
  }
  const best = distance[goal]!,
    path: number[] = [];
  function result(message: string, valid = false, bad?: number) {
    return {
      message,
      path,
      best,
      bad,
      valid,
      optimal: valid && path.length - 1 === best,
    };
  }
  if (!Array.isArray(answer) || answer.length > 60)
    return result("Return a list of up to 60 cell IDs.");
  if (!answer.length)
    return best < 0
      ? result("Correct · the beacon is unreachable.", true)
      : result("No route returned. An escape exists.");
  for (const [index, id] of answer.entries()) {
    if (!Number.isInteger(id) || id < 0 || id > goal)
      return result("Invalid cell at index " + index + ".");
    if (!index && id !== 0) return result("Start at cell 0.", false, id);
    const previous = path.at(-1);
    const why = cells[id]
      ? "is a wall"
      : previous !== undefined && !adjacent(previous, id, width)
        ? "is not adjacent"
        : "";
    if (why)
      return result(
        "Move " +
          index +
          " · " +
          id +
          " (" +
          Math.floor(id / width) +
          ", " +
          (id % width) +
          ") " +
          why +
          ". Stopped at " +
          (previous ?? "start") +
          ".",
        false,
        id,
      );
    path.push(id);
  }
  if (path.at(-1) !== goal) return result("Finish at " + goal + ".");
  const extra = path.length - 1 - best;
  return result(
    extra
      ? "Escaped! Save " + extra + " more move" + (extra === 1 ? "" : "s") + "."
      : "Both goals complete · shortest route!",
    true,
  );
}
