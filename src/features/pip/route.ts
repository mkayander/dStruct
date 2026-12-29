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

// A fixed set of movement instructions for the 5×5 pilot. Never interpret
// strings as JS or Python. The same checker catches walls and row wrapping.
export function moves(source: string) {
  const route = [0],
    lines = [0];
  if (source.trim() === "[]") return { route: [], lines: [] };
  for (const [index, line] of source.split("\n").entries()) {
    if (!line.trim()) continue;
    const match = /^\s*(up|down|left|right)\((\d{0,2})\)\s*;?\s*$/.exec(line);
    if (!match || (match[2] && Number(match[2]) < 1))
      throw Error(
        "Line " + (index + 1) + " · Use one move per line, like right(2).",
      );
    const count = Number(match[2] || 1);
    if (route.length + count > 60)
      throw Error("Line " + (index + 1) + " · Limit the route to 59 moves.");
    const delta =
      match[1] === "left"
        ? -1
        : match[1] === "right"
          ? 1
          : match[1] === "up"
            ? -5
            : 5;
    for (let i = 0; i < count; i++) {
      route.push(route.at(-1)! + delta);
      lines.push(index + 1);
    }
  }
  return { route, lines };
}
