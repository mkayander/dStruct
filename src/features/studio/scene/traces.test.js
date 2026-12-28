import assert from "node:assert/strict";
import { it } from "vitest";

import { lookup, makeTrace } from "./traces.js";

it("replays 300 seeded scenes at exact boundaries and matches independent results", () => {
  for (let k = 0; k < 100; k++) {
    for (let middle of [0, 1, 2]) {
      let time = makeTrace(middle, 43 + 13 * k),
        values = time.steps.at(-1),
        first = time.steps[0];
      assert(values.done);
      assert(0 <= time.feature && time.feature < time.time);
      for (let size = 0; size < time.steps.length; size++) {
        let st = time.steps[size];
        assert.equal(lookup(time, st.t).idx, size);
        assert(st.line <= time.src.split("\n").length);
      }
      if (middle === 0) {
        assert.deepEqual(
          values.a,
          [...first.a].sort((valuesValue, target) => valuesValue - target),
        );
        for (let i = 0; i < time.steps.length - 1; i++) {
          let { a: values, i: x, j: y } = time.steps[i],
            value = [...values];
          [value[x], value[y]] = [value[y], value[x]];
          assert.deepEqual(value, time.steps[i + 1].a);
        }
      }
      if (middle === 1) {
        let out = [];
        for (let j = 1; j <= 8; j *= 2)
          out.push(...first.a.slice(j - 1, 2 * j - 1).reverse());
        assert.deepEqual(out, values.a);
        assert.deepEqual(values.stats, [15, 7]);
      }
      if (middle === 2) {
        let { walls, n: size, start, goal, path } = time.aux;
        let duration = walls.map(() => Infinity);
        duration[start] = 0;
        for (let run = 0; run < walls.length; run++) {
          let changed = false;
          for (let i = 0; i < walls.length; i++)
            if (!walls[i]) {
              for (let j of [i + size, i - size, i + 1, i - 1])
                if (
                  Math.abs((i % size) - (j % size)) < 2 &&
                  duration[i] > duration[j] + 1
                ) {
                  duration[i] = duration[j] + 1;
                  changed = true;
                }
            }
          if (!changed) break;
        }
        assert.equal(duration[goal], path.length - 1);
        assert.equal(duration[goal], values.stats[1]);
        path.forEach((second, i) => {
          assert(!walls[second]);
          assert.equal(i, duration[second]);
          if (i) assert([1, size].includes(Math.abs(second - path[i - 1])));
        });
      }
    }
  }
});
