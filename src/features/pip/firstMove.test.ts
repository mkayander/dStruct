import { describe, expect, it } from "vitest";

import {
  firstMove,
  firstMoveEdit,
  gridDecision,
  movedOnce,
  starter,
} from "./firstMove";
import { boards, check } from "./route";

describe("Escape first move", () => {
  const grid = boards[0]!;
  const suggest = (cells: number[][]) =>
    firstMove(0, "javascript", starter.javascript, cells);

  it("uses a legal neighbor on the displayed board, including a different row width", () => {
    expect(suggest(grid)?.next).toBe(1);
    expect(suggest(boards[1]!)?.next).toBe(5);
    expect(
      suggest([
        [0, 1, 0],
        [0, 0, 0],
      ])?.next,
    ).toBe(3);
  });

  it("gives no move from a blocked start, a trapped cell or a finished board", () => {
    expect(
      suggest([
        [1, 0],
        [0, 0],
      ]),
    ).toBeUndefined();
    expect(
      suggest([
        [0, 1],
        [1, 0],
      ]),
    ).toBeUndefined();
    expect(suggest([[0]])).toBeUndefined();
  });

  it.each(["python", "javascript"] as const)(
    "inserts only the second cell in the pristine %s draft",
    (language) => {
      const code = starter[language];
      const move = firstMove(0, language, code, grid)!;
      const { offset, text } = firstMoveEdit(move, language, code)!;
      const edited = code.slice(0, offset) + text + code.slice(offset);
      expect(edited).toBe(code.replace("[0]", "[0, 1]"));
      expect(edited.split("\n")[2]?.trim()).toBe(move.line);
      expect(firstMove(0, language, edited, grid)).toBeUndefined();
      expect(firstMove(1, language, code, grid)).toBeUndefined();
      expect(firstMove(0, language, code + " ", grid)).toBeUndefined();
    },
  );

  it("rejects stale proposals after editing or switching language", () => {
    const move = suggest(grid)!;
    expect(
      firstMoveEdit(
        move,
        "javascript",
        starter.javascript.replace("cell IDs", "route"),
      ),
    ).toBeUndefined();
    expect(firstMoveEdit(move, "python", starter.javascript)).toBeUndefined();
    expect(firstMoveEdit(move, "python", starter.python)).toBeUndefined();
  });

  it("acknowledges only a legal incomplete move without granting completion or masking errors", () => {
    const result = check(grid, [0, 5]);
    expect(movedOnce(0, result)).toBe(true);
    expect(result.valid).toBe(false);
    expect(movedOnce(1, result)).toBe(false);
    for (const answer of [[0], [0, 1, 6], [0, 1, "2"], [0, 1, 2], [0, 24]]) {
      expect(movedOnce(0, check(grid, answer))).toBe(false);
    }
  });
});

it("maps a row boundary and a changed wall to the same lookup in either language", () => {
  const grid = [
    [0, 1, 0],
    [1, 0, 0],
  ];
  for (const language of ["javascript", "python"] as const) {
    expect(gridDecision(grid, 2, language)?.lookup).toBe("grid[0][2]");
    expect(gridDecision(grid, 3, language)).toMatchObject({
      lookup: "grid[1][0]",
      cell: 3,
      row: 1,
      column: 0,
      value: 1,
    });
    expect(gridDecision(boards[0]!, 1, language)?.value).toBe(0);
    expect(gridDecision(boards[1]!, 1, language)?.value).toBe(1);
    for (const id of [-1, 0.5, 6])
      expect(gridDecision(grid, id, language)).toBeUndefined();
  }
});
