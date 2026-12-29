import type { Operation, Recording } from "./scene/traces";

const alternatives = {
  "bubble-v1": {
    src: `function bubbleSort(a) {
  for (let end = a.length - 1; end > 0; end--) {
    for (let i = 0; i < end; i++) {
      if (a[i] > a[i + 1]) swap(a, i, i + 1)
    }
  }
}`,
    reason: "Swap adjacent values to move the larger one toward the end.",
    line: 4,
  },
  "insertion-v1": {
    src: `function insertionSort(a) {
  for (let i = 1; i < a.length; i++) {
    for (let j = i; j > 0 && a[j - 1] > a[j]; j--) {
      swap(a, j - 1, j)
    }
  }
}`,
    reason: "Move this value left until it fits in the sorted prefix.",
    line: 4,
  },
  "selection-v1": {
    src: `function selectionSort(a) {
  for (let i = 0; i < a.length - 1; i++) {
    let min = i
    for (let j = i + 1; j < a.length; j++) {
      if (a[j] < a[min]) min = j
    }
    if (i !== min) swap(a, i, min)
  }
}`,
    reason:
      "Place the smallest remaining value at the start of the unsorted range.",
    line: 7,
  },
};

export function sortVariant(
  base: Recording,
  id: string,
  name: string,
): Recording {
  const algorithm = alternatives[id as keyof typeof alternatives];
  if (!algorithm) return base;
  const values = base.steps[0]!.a!.slice();
  const steps: Operation[] = [];
  const sounds: Recording["sounds"] = [];
  let comparisons = 0,
    time = 0;
  function larger(i: number, j: number) {
    comparisons++;
    return values[i]! > values[j]!;
  }
  function swap(i: number, j: number, outer: number) {
    const first = values[i]!,
      second = values[j]!;
    const duration = id === "selection-v1" ? 0.28 : 0.105;
    steps.push({
      t: time,
      d: duration,
      a: values.slice(),
      i,
      j,
      outer,
      line: algorithm.line,
      stats: [comparisons, steps.length],
      event: "Swapping <b>" + first + "</b> and <b>" + second + "</b>",
      reason: algorithm.reason,
    });
    sounds.push(
      {
        t: time,
        kind: "drop",
        v: (first - 1) / (values.length - 1),
        x: (i / values.length) * 1.5 - 0.75,
      },
      {
        t: time + duration * 0.78,
        kind: "lock",
        v: (second - 1) / (values.length - 1),
        x: (j / values.length) * 1.5 - 0.75,
      },
    );
    values[i] = second;
    values[j] = first;
    time += duration;
  }
  if (id === "bubble-v1") {
    for (let end = values.length - 1; end > 0; end--)
      for (let i = 0; i < end; i++) if (larger(i, i + 1)) swap(i, i + 1, end);
  } else if (id === "insertion-v1") {
    for (let i = 1; i < values.length; i++)
      for (let j = i; j > 0 && larger(j - 1, j); j--) swap(j - 1, j, i);
  } else {
    for (let i = 0; i < values.length - 1; i++) {
      let min = i;
      for (let j = i + 1; j < values.length; j++) if (larger(min, j)) min = j;
      if (min !== i) swap(i, min, i);
    }
  }
  const done = base.steps.at(-1)!;
  steps.push({
    ...done,
    updates: undefined,
    t: time,
    a: values,
    line: algorithm.src.split("\n").length,
    stats: [comparisons, steps.length],
    reason: "The values are now in ascending order.",
  });
  sounds.push({ kind: "end", t: time + 0.3, v: 1, x: 0 });
  return {
    ...base,
    src: algorithm.src,
    meta: [
      name,
      "Comparisons",
      "Swaps",
      id.split("-")[0] + ".js",
      "Time O(n²) · Space O(1)",
    ],
    steps,
    sounds,
    time: time + done.d,
  };
}

export function depthFirst(base: Recording): Recording {
  const { walls, n: width, start, goal } = base.aux;
  if (!walls || !width || start === undefined || goal === undefined)
    throw new Error("Missing maze");
  const pending = [start];
  const parent = new Map<number, number>();
  const seen = new Set(pending);
  const dist = walls.map(() => -1);
  const steps: Operation[] = [];
  const sounds: Recording["sounds"] = [];
  let time = 0;
  function activate(cell: number) {
    sounds.push({
      t: time,
      kind: "cells",
      wave: { columns: width!, rows: width!, cells: [cell] },
      v: 0,
      x: 0,
    });
  }
  while (pending.length) {
    const cell = pending.pop()!;
    const depth = steps.length;
    dist[cell] = depth;
    activate(cell);
    if (cell !== goal) {
      for (const next of [cell + 1, cell + width, cell - 1, cell - width]) {
        if (
          next < 0 ||
          next >= walls.length ||
          Math.abs((next % width) - (cell % width)) > 1 ||
          walls[next] ||
          seen.has(next)
        )
          continue;
        parent.set(next, cell);
        seen.add(next);
        pending.push(next);
      }
    }
    steps.push({
      t: time,
      d: 0.155,
      line: 6,
      depth,
      group: [cell],
      pending: pending.slice().reverse(),
      stats: [depth + 1, pending.length],
      event: "Visiting cell <b>" + cell + "</b>",
      reason:
        "Pop the most recently discovered cell. Keep earlier branches on the stack.",
    });
    time += 0.155;
    if (cell === goal) break;
  }
  const path = [];
  for (
    let cell: number | undefined = goal;
    cell !== undefined;
    cell = parent.get(cell)
  )
    path.unshift(cell);
  const max = path.length - 1,
    visited = steps.length;
  for (let i = 0; i <= max; i++) {
    activate(path[max - i]!);
    steps.push({
      t: time,
      d: 0.104,
      line: 8,
      depth: visited - 1,
      pathAt: i,
      stats: [visited, 0],
      event: "Tracing the <b>" + max + "-move</b> path",
      reason: "Follow parent links from the goal back to the start.",
    });
    time += 0.104;
  }
  steps.push({
    ...steps.at(-1)!,
    t: time,
    d: 1.5,
    done: true,
    event: "First path · <b>" + max + " moves</b>",
    reason: "DFS reaches the goal without guaranteeing a shortest path.",
  });
  sounds.push({ kind: "end", t: time, v: 0.86, x: 0 });
  const src = base.src
    .replace("function bfs", "function dfs")
    .replaceAll(/\bq\b/g, "stack")
    .replace("stack.shift()", "stack.pop()");
  return {
    ...base,
    src,
    meta: [
      "Depth-first search",
      "Visited",
      "Stack",
      "dfs.js",
      "Time O(V + E) · Space O(V)",
    ],
    steps,
    sounds,
    time: time + 1.5,
    aux: { n: width, start, goal, walls, dist, path, max },
  };
}
