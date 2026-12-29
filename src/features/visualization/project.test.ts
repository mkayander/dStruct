import { expect, it } from "vitest";

import { graphView } from "#/features/sandbox/mapping";
import type { RecordValue } from "#/features/sandbox/values";
import { liveCue } from "#/features/studio/scene/liveCue";

import { ordered, visual } from "./project";
import { sampleScene, transition } from "./transition";

function record(
  fields: Record<string, unknown>,
  id = 1,
  kind = "object",
): RecordValue {
  return { fields, $id: id, kind, more: false };
}
function sequence(...items: unknown[]) {
  return record({ ...items }, 1, "list");
}
function view(...items: unknown[]) {
  return visual(sequence(...items))!;
}

it("keeps explicit stack and queue indexes aligned with recorded sequence order", () => {
  const values = sequence("x", "y", "x");
  const stack = ordered(values, "stack")!;
  const queue = ordered(values, "queue")!;
  expect(stack.marks.map((mark) => mark.value)).toEqual(["x", "y", "x"]);
  expect(stack.marks.map((mark) => mark.label)).toEqual(["0", "1", "2"]);
  expect(stack.marks[2]!.y).toBeGreaterThan(stack.marks[0]!.y);
  expect(queue.marks[0]!.x).toBeLessThan(queue.marks[2]!.x);
  expect(ordered({ ...values, more: true }, "queue")).toBeNull();
  expect(ordered(sequence(), "stack")?.marks).toEqual([]);
});

it("retains duplicate slots, highlights an observed pop, and reverses the empty transition", () => {
  const pair = view("b", "b");
  const one = view("b");
  const empty = view();
  expect(pair.marks.map((mark) => mark.id)).toEqual(["0", "1"]);
  const removal = transition(pair, one, 5)!;
  expect(removal).toMatchObject({
    source: 5,
    removed: ["1"],
    active: "1",
    writes: [],
  });
  expect(sampleScene(one, removal, 0)).toEqual(pair);
  expect(sampleScene(one, removal, 1)).toEqual(one);
  const reverse = transition(one, pair, 5)!;
  expect(reverse.added).toEqual(["1"]);
  expect(sampleScene(pair, reverse, 0.25)).toEqual(
    sampleScene(one, removal, 0.75),
  );
  expect(transition(one, empty, 6)?.removed).toEqual(["0"]);
  expect(transition(empty, one, 6)?.added).toEqual(["0"]);
});

it("distinguishes writes, a verified exchange and an unrelated replacement", () => {
  const start = view(4, 4, 2);
  expect(transition(start, view(4, 2, 2), 1)).toMatchObject({ writes: ["1"] });
  expect(transition(start, view(4, 2, 2), 1)?.exchange).toBeUndefined();
  expect(transition(start, view(4, 2, 7), 1)?.exchange).toBeUndefined();
  const end = view(4, 2, 4);
  const swap = transition(start, end, 1)!;
  expect(swap.exchange).toEqual(["1", "2"]);
  expect(sampleScene(end, swap, 0.5).marks[1]?.z).not.toBe(0);
  expect(transition(start, start, 1)).toBeNull();
  expect(transition(start, { ...end, objectId: 2 }, 1)).toBeNull();
  expect(transition(start, null, 1)).toBeNull();
  expect(view("5").kind).toBe("list");
  expect(view(5).kind).toBe("array");
  expect(view(...Array(60).fill(1)).marks).toHaveLength(60);
  expect(visual(sequence(...Array(61).fill(1)))).toBeNull();
  expect(visual({ ...sequence(2), more: true })).toBeNull();
  expect(visual(record({ "1": 1 }, 1, "array"))).toBeNull();
  expect(visual(3)).toBeNull();
});
it("targets only observed matrix cells and pans a rotated bar cue", () => {
  const before = view(sequence(1, 2), sequence(3, 4));
  const after = view(sequence(1, 5), sequence(8, 4));
  expect(transition(before, after, 5)?.writes).toEqual(["0:1", "1:0"]);
  expect(liveCue(after, "1:0")?.wave).toEqual({
    rows: 2,
    columns: 2,
    cells: [2],
  });
  expect(visual(sequence(sequence(1), sequence(2, 3)))).toBeNull();
  const array = view(1, 2, 3);
  expect(liveCue(array, "2", Math.PI)?.x).toBe(-liveCue(array, "2")!.x);
});
it("does not mistake aliases, cuts, cycles or missing children for trees", () => {
  const leaf = record({ val: 8, left: null, right: null }, 2);
  const tree = record({ val: 3, left: leaf, right: null });
  const detached = record({ val: 3, left: null, right: null });
  const deletion = transition(visual(tree), visual(detached), 9);
  expect(deletion?.detached).toEqual([
    { from: "1", to: "2", label: "L", directed: true },
  ]);
  expect(deletion?.removed).toEqual(["2"]);
  for (const other of [leaf, { $ref: 2 }, { $ref: 1 }, { $cut: true }]) {
    expect(visual(record({ val: 3, left: leaf, right: other }))).toBeNull();
  }
  expect(visual(record({ val: 3, left: leaf }))).toBeNull();
  const list = record({
    value: "A",
    next: record({ value: "B", next: null }, 8),
  });
  expect(visual(list)?.edges).toEqual([
    { from: "1", to: "8", label: "next", directed: true },
  ]);
});
it("keeps record keys and set membership distinct and declines ambiguous map keys", () => {
  const before = visual(record({ item: 1, tag: "A" }));
  const after = visual(record({ item: "1", tag: "A" }));
  expect(transition(before, after, 1)?.writes).toEqual(["item"]);
  expect(
    visual(record({ 0: 1, 1: "1" }, 1, "set"))?.marks.map((mark) => mark.id),
  ).toEqual(["1", '"1"']);
  expect(
    visual(record({ 0: sequence(1, "a"), 1: sequence("1", "b") }, 1, "map")),
  ).toBeNull();
});
it("requires explicit graph interpretation and preserves isolates, direction, stable positions and zero weights", () => {
  const routes = sequence(sequence(0, 1, 0), sequence(1, 0, 4));
  expect(visual(routes)?.kind).toBe("matrix");
  const edges = graphView(routes, "edges");
  expect(edges?.edges.map((edge) => edge.label)).toEqual(["0", "4"]);
  const adj = graphView(
    sequence(sequence(sequence(1, 0)), sequence(sequence(0, 4)), sequence()),
    "adjacency",
  );
  expect(adj?.marks).toHaveLength(3);
  expect(adj?.edges).toEqual(edges?.edges);
  expect(
    graphView(sequence(sequence(1, 0, 4), sequence(0, 1, 0)), "edges")?.marks,
  ).toEqual(edges?.marks);
  expect(graphView(sequence(sequence(4), sequence()), "adjacency")).toBeNull();
  expect(
    graphView(sequence(sequence(0, 1), sequence(0, 1)), "edges"),
  ).toBeNull();
  expect(graphView(sequence(sequence(0, 1, Infinity)), "edges")).toBeNull();
  for (const size of [8, 50, 500]) {
    const graph = graphView(
      sequence(...Array.from({ length: size }, () => sequence())),
      "adjacency",
    );
    if (size === 8) expect(graph?.marks).toHaveLength(8);
    else expect(graph).toBeNull();
  }
});
