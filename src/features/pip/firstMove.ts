import type { Language } from "../sandbox/drafts";
import { check } from "./route";

export const starter = {
  javascript:
    "function escapeMaze(grid) {\n  // Return the cell IDs in order\n  return [0];\n}",
  python:
    "def escape_maze(grid):\n    # Return the cell IDs in order\n    return [0]",
};

export function firstMove(
  level: number,
  language: Language,
  code: string,
  grid: number[][],
) {
  if (level !== 0 || code !== starter[language] || !grid[0]?.length) return;
  // Reuse the solver's wall and adjacency checks, including on changed boards.
  const next = [1, grid[0].length].find(
    (cell) => check(grid, [0, cell]).path.length === 2,
  );
  if (next === undefined) return;
  const line =
    "return [0, " + next + "]" + (language === "javascript" ? ";" : "");
  return { language, next, line };
}

export type Move = NonNullable<ReturnType<typeof firstMove>>;

// Monaco may have changed since the preview was drawn. Never overwrite the draft.
export function firstMoveEdit(move: Move, language: string, code: string) {
  if (move.language !== language || code !== starter[move.language]) return;
  return { offset: code.indexOf("]"), text: ", " + move.next };
}

export function movedOnce(level: number, result?: ReturnType<typeof check>) {
  // A malformed third ID can also leave a two-cell prefix. Preserve that error.
  return (
    level === 0 &&
    result?.path.length === 2 &&
    result.message === "Finish at 24."
  );
}

export function gridDecision(
  grid: number[][],
  cell: number,
  language: Language,
) {
  const width = grid[0]?.length;
  if (!width || !Number.isInteger(cell) || cell < 0) return;
  const row = Math.floor(cell / width);
  const column = cell % width;
  const value = grid[row]?.[column];
  if (value !== 0 && value !== 1) return;
  const lookup = `grid[${row}][${column}]`;
  const condition =
    language === "python"
      ? `if ${lookup} == 0:\n    path.append(${cell})`
      : `if (${lookup} === 0) {\n  path.push(${cell});\n}`;
  return { cell, row, column, value, lookup, condition };
}
