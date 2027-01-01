import { boards } from "./route";

export const names = [
  "Help Pip escape",
  "Save the battery",
  "A new maze",
  "No way out",
  "Diagonal dash",
  "Break through",
  "Rising water",
  "Last safe crossing",
];
export const heights = [
  0, 1, 2, 3, 4, 24, 23, 22, 21, 5, 12, 13, 14, 15, 16, 11, 17, 18, 19, 20, 10,
  9, 8, 7, 6,
];
export const schedule = [
  6, 14, 15, 16, 18, 20, 21, 17, 0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 19,
  22, 23, 24,
];
function matrix(values: number[]) {
  return Array.from({ length: 5 }, (_, row) =>
    values.slice(row * 5, row * 5 + 5),
  );
}
export function terrain(level: number, time: number) {
  if (level === 4) return boards[0]!;
  if (level === 5) return boards[2]!;
  return matrix(
    heights.map((height, id) =>
      Number(level === 6 ? height > time : schedule.indexOf(id) < time),
    ),
  );
}
export function argsFor(level: number) {
  if (level === 7)
    return [5, 5, schedule.map((id) => [1 + Math.floor(id / 5), 1 + (id % 5)])];
  if (level === 6) return [matrix(heights)];
  if (level === 5) return [boards[2], 1];
  return [boards[0]];
}
export function near(
  first: number,
  next: number,
  diagonal: boolean,
  width = 5,
) {
  const horizontal = Math.abs((first % width) - (next % width)),
    vertical = Math.abs(Math.floor(first / width) - Math.floor(next / width));
  return (
    (diagonal ? Math.max(horizontal, vertical) : horizontal + vertical) === 1
  );
}
// Each queue entry keeps the remaining wall budget. A later arrival with
// a charge can still reach cells that an earlier arrival could not.
export function referenceRoute(level: number, grid: number[][]) {
  const width = grid[0]?.length;
  if (!width || grid.some((row) => row.length !== width)) return [];
  const cells = grid.flat();
  const starts =
    level === 7 ? Array.from({ length: width }, (_, column) => column) : [0];
  const queue = starts
    .filter((id) => !cells[id])
    .map((id) => ({ route: [id], charge: Number(level === 5) }));
  const seen = new Set<number>();
  for (const { route, charge } of queue) {
    const id = route.at(-1)!;
    if (level === 7 ? id >= cells.length - width : id === cells.length - 1)
      return route;
    const key = id * 2 + charge;
    if (seen.has(key)) continue;
    seen.add(key);
    for (let next = 0; next < cells.length; next++) {
      if (near(id, next, level === 4, width) && charge >= cells[next]!)
        queue.push({ route: [...route, next], charge: charge - cells[next]! });
    }
  }
  return [];
}
export function witness(level: number, time: number) {
  return referenceRoute(level, terrain(level, time));
}
export function optimum(level: number) {
  if (level < 6) return witness(level, 0).length - Number(level === 5);
  for (let time = 0; time <= 25; time++) {
    if (
      level === 6 ? witness(level, time).length : !witness(level, time).length
    )
      return level === 6 ? time : time - 1;
  }
  throw Error("Invalid flood schedule");
}
export { progress } from "./progress";

export function challenge(level: number, value: unknown) {
  const best = optimum(level);
  const path: number[] = [];
  function result(message: string, valid = false, bad?: number) {
    return { message, valid, optimal: valid, bad, path, best };
  }
  if (!Array.isArray(value)) {
    if (!Number.isInteger(value)) return result("Return one integer.");
    if (level === 7 && (Number(value) < 0 || Number(value) > schedule.length))
      return result("Return a day from 0 to " + schedule.length + ".");
    if (value !== best)
      return result(
        level === 7
          ? Number(value) > best
            ? "No dry crossing remains. Try earlier."
            : "A later crossing is possible."
          : Number(value) > best
            ? "You can do better."
            : "Too low. Check the first blocked tile.",
      );
    path.push(...witness(level, best));
    return result("Correct! One possible route is shown.", true);
  }
  if (level >= 6) return result("Return one integer.");
  const cells = terrain(level, 0).flat();
  let budget = Number(level === 5);
  for (const id of value) {
    if (!Number.isInteger(id) || id < 0 || id > 24)
      return result("Use IDs 0–24.");
    if (!path.length ? id !== 0 : !near(path.at(-1)!, id, level === 4))
      return result(
        path.length ? "Choose a neighboring cell." : "Start at 0.",
        false,
        id,
      );
    if (cells[id] && --budget < 0)
      return result(
        level === 5 ? "No charges left." : "Avoid walls.",
        false,
        id,
      );
    path.push(id);
  }
  if (path.at(-1) !== 24) return result("Finish at 24.");
  if (path.length - Number(level === 5) !== best)
    return result("Route found. Try a shorter path.");
  return result("Shortest route found!", true);
}

// Physical heights are deliberately compressed so the back row stays visible.
// Uniform-cost floors only undulate slightly. Water and walls have distinct profiles.
export function elevation(
  level: number,
  id: number,
  blocked: boolean,
  visited: boolean,
) {
  if (level === 6) return heights[id]! * 0.032;
  if (level === 7 && blocked) return -0.11;
  const row = Math.floor(id / 5),
    col = id % 5;
  const base = 0.035 * (Math.abs(row - 2) + Math.abs(col - 2));
  if (level === 5 && blocked) return visited ? base : base + 0.49;
  if (blocked) return base + 0.32;
  return base;
}
