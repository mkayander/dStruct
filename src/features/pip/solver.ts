import type { Observation } from "../sandbox/protocol";
import { boards, check } from "./route";

export type Read = { id: number; line: number };

export function gridReads(events: Observation[]): Read[] {
  const reads: Read[] = [];
  for (const event of events) {
    if (event.kind !== "highlight" || event.scope !== "pip") continue;
    try {
      const pair: unknown = JSON.parse(event.value);
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        !pair.every(
          (index) => Number.isInteger(index) && index >= 0 && index < 5,
        )
      )
        continue;
      reads.push({ id: pair[0] * 5 + pair[1], line: event.line });
    } catch {
      /* An incomplete observation cannot position the cursor. */
    }
  }
  return reads;
}

// A fresh VM checks a second input. Closing the first move rules out
// replaying any fixed path, including an alternate shortest answer.
export function variation(level: number, path: number[]) {
  if (level < 4) {
    const grid =
      level === 3
        ? boards[0]!
        : Array.from({ length: 5 }, (_, row) =>
            Array.from({ length: 5 }, (_, col) =>
              Number(row * 5 + col === path[1]),
            ),
          );
    return {
      args: [grid],
      escape: level === 0 ? grid : undefined,
      accepts(value: unknown) {
        const report = check(grid, value);
        return report.valid && (level === 0 || level === 3 || report.optimal);
      },
    };
  }
  const tests = [
    {
      args: [
        [
          [0, 1, 1],
          [1, 0, 1],
          [1, 1, 0],
        ],
      ],
      answer: 3,
    },
    {
      args: [
        [
          [0, 1, 0],
          [1, 1, 0],
          [0, 0, 0],
        ],
        1,
      ],
      answer: 4,
    },
    {
      args: [
        [
          [0, 2],
          [1, 3],
        ],
      ],
      answer: 3,
    },
    {
      args: [
        2,
        2,
        [
          [1, 1],
          [1, 2],
          [2, 1],
          [2, 2],
        ],
      ],
      answer: 1,
    },
  ];
  const test = tests[level - 4]!;
  return {
    args: test.args,
    accepts: (value: unknown) => value === test.answer,
  };
}

export type SecondFailure = {
  args: unknown[];
  maze?: {
    grid: number[][];
    report?: ReturnType<typeof check>;
    caption: string;
  };
};

// Keep the exact tested input and only the validated prefix of the second
// answer. Switching boards never runs user code or guesses a replacement step.
export async function secondFailure(
  level: number,
  path: number[],
  solve: (input: unknown[], record: false) => Promise<unknown>,
): Promise<SecondFailure | undefined> {
  const test = variation(level, path);
  const { args, escape: grid } = test;
  let answer: unknown;
  try {
    answer = await solve(args, false);
  } catch (reason) {
    if (!grid) throw reason;
    return {
      args,
      maze: {
        grid,
        caption: reason instanceof Error ? reason.message : "Unable to run.",
      },
    };
  }
  if (!grid) return test.accepts(answer) ? undefined : { args };
  const report = check(grid, answer);
  if (report.valid) return;
  const last = report.path.at(-1);
  const bad = report.bad;
  let caption = report.message;
  if (last !== undefined && bad !== undefined)
    caption =
      last +
      " → " +
      bad +
      (grid.flat()[bad] ? " hits a wall." : " is not adjacent.");
  else if (last !== undefined) caption = "Stopped at " + last + ". " + caption;
  return { args, maze: { grid, report, caption } };
}
