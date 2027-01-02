import { clamp, randgen } from "./math.js";

const samples = [
  `function quickSort(a, lo, hi) {
  if (lo >= hi) return
  const p = a[(lo + hi) >> 1]
  let i = lo, j = hi
  while (i <= j) {
    while (a[i] < p) i++
    while (a[j] > p) j--
    if (i <= j) {
      if (i < j) swap(a, i, j)
      i++
      j--
    }
  }
  quickSort(a, lo, j)
  quickSort(a, i, hi)
}`,
  `function invert(node) {
  if (!node) return null
  invert(node.left)
  invert(node.right)
  const left = node.left
  node.left = node.right
  node.right = left
  return node
}`,
  `function bfs(start, goal) {
  const q = [start]
  const seen = new Set(q)
  const prev = new Map()
  while (q.length) {
    const cell = q.shift()
    if (cell === goal) {
      return path(prev, goal)
    }
    for (const n of open(cell)) {
      if (seen.has(n)) continue
      seen.add(n)
      prev.set(n, cell)
      q.push(n)
    }
  }
  return []
}`,
];
const meta = [
  [
    "Quick sort",
    "Comparisons",
    "Swaps",
    "quickSort.js",
    "Average O(n log n) · Worst O(n²)",
  ],
  [
    "Invert binary tree",
    "Visited",
    "Swaps",
    "invert.js",
    "Time O(n) · Stack O(height)",
  ],
  [
    "Breadth-first search",
    "Visited",
    "Distance",
    "bfs.js",
    "Time O(V + E) · Space O(V)",
  ],
];
export function makeTrace(mode, seed) {
  let rng = randgen(seed),
    steps = [],
    sounds = [],
    time = 0,
    score = 0,
    feature,
    aux = {};
  function step(duration, data) {
    steps.push({
      ...data,
      t: time,
      d: duration,
    });
    const started = time;
    time += duration;
    return started;
  }
  function sound(timeValue, kind, second, x = 0) {
    sounds.push({
      t: timeValue,
      kind,
      v: second,
      x,
    });
  }
  function shuffle(values) {
    for (let i = values.length - 1; i > 0; i--) {
      let j = Math.floor(rng() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }
  const nums = (size) =>
    Array.from(
      {
        length: size,
      },
      (_, i) => i + 1,
    );
  if (mode === 0) {
    if (seed === 43) rng = randgen(41);
    const size = 60,
      values = shuffle(nums(size));
    let comp = 0,
      swaps = 0;
    // Buffer scalar writes between visible swaps. Do not copy the ring for
    // individual pointer movements or change animation timings.
    let updates = [];
    function sort(lo, hi, callers = []) {
      const frame = [
        ...callers.map(({ values }) => [values.lo, values.hi]),
        [lo, hi],
      ];
      function write(line, python, locals) {
        // Keep only the suspended call site, never a copy of its whole history.
        const site = { line, python, values: { lo, hi, ...locals } };
        updates.push({ ...site, frame, callers });
        return site;
      }
      write(1, 2, {});
      if (lo >= hi) return;
      let pivot = values[(lo + hi) >> 1],
        i = lo,
        j = hi;
      write(3, 5, { pivot });
      const pointers = () => ({ pivot, i, j });
      write(4, 6, pointers());
      while (i <= j) {
        while (++comp && values[i] < pivot) {
          i++;
          write(6, 9, pointers());
        }
        while (++comp && values[j] > pivot) {
          j--;
          write(7, 11, pointers());
        }
        if (i <= j) {
          if (i !== j) {
            let first = values[i],
              second = values[j],
              duration = 0.206 + (0.112 * (j - i)) / size;
            write(9, 14, pointers());
            let timeValue = step(duration, {
              updates,
              a: values.slice(),
              i,
              j,
              u: first,
              v: second,
              pivot,
              lo,
              hi,
              stats: [comp, swaps],
              line: 9,
              event: "Swapping <b>" + first + "</b> and <b>" + second + "</b>",
              reason:
                "Pivot " +
                pivot +
                " splits positions " +
                (lo + 1) +
                "–" +
                (hi + 1) +
                ". Move " +
                second +
                " left and " +
                first +
                " right, then advance both pointers.",
            });
            updates = [];
            const progress =
              Math.abs(j - i - 22) +
              0.73 * Math.abs(i + j - 59) +
              0.38 * Math.abs(swaps - 14) +
              0.13 * Math.abs(second - 25) +
              0.14 * Math.abs(first - 48);
            if (!feature || progress < score) {
              score = progress;
              feature = timeValue + 0.32 * duration;
            }
            sound(
              timeValue + 0.012,
              "drop",
              first / size,
              (i / size) * 1.5 - 0.75,
            );
            sound(
              timeValue + duration * 0.81,
              "lock",
              second / size,
              (j / size) * 1.5 - 0.75,
            );
            [values[i], values[j]] = [values[j], values[i]];
            swaps++;
          }
          i++;
          write(10, 15, pointers());
          j--;
          write(11, 16, pointers());
        }
      }
      sort(lo, j, [...callers, write(14, 17, pointers())]);
      sort(i, hi, [...callers, write(15, 18, pointers())]);
    }
    sort(0, size - 1);
    if (seed === 43)
      feature =
        steps.find((value) => value.i === 17 && value.j === 41).t + 0.055;
    let finish = step(2.42, {
      updates: [...updates, { line: 16, python: 20, frame: [], values: {} }],
      a: values.slice(),
      event: "All <b>" + size + "</b> values in order",
      stats: [comp, swaps],
      line: 16,
      reason:
        "Each partition is sorted. Walking clockwise from the left gives the values 1 through " +
        size +
        ".",
      done: true,
    });
    for (let j = 0; j < size; j += 2)
      sound(
        finish + 0.03 + j * 0.023,
        "sweep",
        j / size,
        (j / size) * 1.2 - 0.6,
      );
    sound(finish + 1.45, "end", 1);
  } else if (mode === 1) {
    let values = nums(15);
    if (seed !== 43) values = shuffle(values);
    let seen = 0,
      swaps = 0;
    function visit(i) {
      const val = values[i],
        leaf = i > 6;
      let timeValue = step(leaf ? 0.37 : 0.43, {
        a: values.slice(),
        i,
        visit: true,
        stats: [++seen, swaps],
        event: "Visiting node <b>" + val + "</b>",
        line: leaf ? 8 : 3,
        reason: leaf
          ? "This leaf has no children to swap. Return it to the parent."
          : "Visit the left and right subtrees of node " +
            val +
            " before exchanging their positions.",
      });
      sound(timeValue + 0.02, "node", (15 - val) / 15, i % 2 ? -0.3 : 0.3);
      if (leaf) return;
      visit(i * 2 + 1);
      visit(i * 2 + 2);
      let first = values[i * 2 + 1],
        second = values[i * 2 + 2],
        duration = i === 0 ? 2.16 : i < 3 ? 1.72 : 1.26;
      let t1 = step(duration, {
        a: values.slice(),
        i,
        stats: [seen, swaps],
        event:
          "Node <b>" +
          val +
          "</b> swaps <b>" +
          first +
          "</b> and <b>" +
          second +
          "</b>",
        line: 6,
        reason:
          "Save the left child. Move the entire subtree rooted at " +
          second +
          " to the left and reconnect " +
          first +
          " on the right.",
      });
      if (i === 2) feature = t1 + 0.19 * duration;
      sound(t1 + 0.08, "move", i / 6);
      sound(t1 + duration * 0.88, "lock", val / 15);
      for (let size = 1; (i + 1) * 2 ** size - 1 < values.length; size++) {
        let left = (i + 1) * 2 ** size - 1,
          right = left + 2 ** (size - 1);
        for (let k = 0; k < 2 ** (size - 1); k++) {
          let ii = k + left,
            jj = k + right;
          [values[ii], values[jj]] = [values[jj], values[ii]];
        }
      }
      swaps++;
    }
    visit(0);
    let finish = step(1.86, {
      a: values.slice(),
      i: 0,
      done: true,
      stats: [seen, swaps],
      event: "All <b>7</b> branches mirrored",
      line: 8,
      reason:
        "Each internal node swapped its left and right children. Every value is still present exactly once.",
    });
    sound(finish + 0.3, "end", 0.75);
  } else {
    const size = 15,
      count = size * size,
      start = 0,
      goal = count - 1;
    let walls, dist, queue, prev, idx;
    do {
      walls = Array.from(
        {
          length: count,
        },
        (_, i) => rng() < 0.228 && i !== start && i !== goal,
      );
      dist = Array(count).fill(-1);
      dist[start] = 0;
      queue = [start];
      prev = [];
      idx = 0;
      while (idx < queue.length) {
        let cur = queue[idx++];
        if (cur === goal) break;
        for (let next of [cur + 1, cur + size, cur - 1, cur - size]) {
          if (
            next < 0 ||
            next >= count ||
            dist[next] !== -1 ||
            walls[next] ||
            Math.abs((cur % size) - (next % size)) > 1
          )
            continue;
          dist[next] = dist[cur] + 1;
          prev[next] = cur;
          queue.push(next);
        }
      }
    } while (dist[goal] < 0 || idx < 125);
    const path = [];
    for (let i = goal; i != null; i = prev[i]) path.push(i);
    path.reverse();
    let max = dist[goal];
    aux = {
      dist,
      n: size,
      walls,
      prev,
      start,
      goal,
      path,
      max,
    };
    function activate(stamp, cells) {
      sounds.push({
        t: stamp,
        kind: "cells",
        x: 0,
        v: 0,
        wave: { columns: size, rows: size, cells },
      });
    }
    let last = 0;
    for (let i = 0; i <= max; i++) {
      let group = queue.slice(0, idx).filter((j) => dist[j] === i);
      last += group.length;
      let timeValue = step(0.286, {
        depth: i,
        group,
        // All cells queued at this boundary are one level ahead, except
        // when the goal interrupts the last layer before it drains.
        pending: queue
          .slice(last)
          .filter((cell) => i === max || dist[cell] === i + 1),
        stats: [last, i],
        event: "Exploring distance <b>" + i + "</b>",
        line: i === max ? 7 : 14,
        reason:
          "The queue processes cells in layers. This layer visits " +
          group.length +
          " " +
          (group.length === 1 ? "cell" : "cells") +
          " at distance " +
          i +
          " from the start. Only four directions are allowed.",
      });
      activate(timeValue, group);
    }
    for (let i = 0; i <= max; i++) {
      let timeValue = step(0.104, {
        depth: max,
        pathAt: i,
        stats: [last, max],
        event: "Tracing the <b>" + max + "-move</b> path",
        line: 8,
        reason:
          "Follow the stored parent of each cell from goal to start. The first path found by breadth-first search in this grid uses the fewest moves.",
      });
      activate(timeValue, [path[max - i]]);
      if (i === Math.floor(max * 0.77)) feature = timeValue + 0.07;
    }
    let finish = step(2.1, {
      depth: max,
      pathAt: max,
      done: true,
      stats: [last, max],
      event: "Shortest path · <b>" + max + " moves</b>",
      line: 8,
      reason:
        "The highlighted route connects the two beacons in " +
        max +
        " moves, excluding the starting cell.",
    });
    sound(finish, "end", 0.86);
  }
  return {
    steps,
    sounds,
    time,
    feature,
    aux,
    meta: meta[mode],
    src: samples[mode],
    mode,
  };
}
export function lookup(trace, at) {
  let lo = 0,
    hi = trace.steps.length;
  while (lo + 1 < hi) {
    let middle = (lo + hi) >> 1;
    if (trace.steps[middle].t <= at) lo = middle;
    else hi = middle;
  }
  const item = trace.steps[lo];
  return {
    item,
    idx: lo,
    f: clamp((at - item.t) / item.d),
  };
}
