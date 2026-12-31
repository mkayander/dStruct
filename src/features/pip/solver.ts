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
