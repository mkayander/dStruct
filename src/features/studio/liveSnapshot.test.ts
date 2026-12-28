import { expect, it } from "vitest";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArrayDataState } from "#/entities/dataStructures/array/model/arraySlice";
import type { TreeData } from "#/entities/dataStructures/node/model/nodeSlice";

import { arraySnapshot, nodeSnapshot } from "./liveSnapshot";

function sampleTree(): TreeData {
  const nodes = ["root", "left", "right"].map((id, index) => ({
    id,
    argType: ArgumentType.BINARY_TREE as const,
    depth: index === 0 ? 0 : 1,
    x: 0,
    y: 0,
    value: index === 0 ? 5 : 3,
    childrenIds:
      index === 0 ? (["left", "right"] as (string | undefined)[]) : [],
  }));
  return {
    type: ArgumentType.BINARY_TREE,
    rootId: "root",
    maxDepth: 1,
    order: 0,
    nodes: {
      ids: nodes.map((item) => item.id),
      entities: Object.fromEntries(nodes.map((item) => [item.id, item])),
    },
    hiddenNodes: { ids: [], entities: {} },
    edges: { ids: [], entities: {} },
    initialNodes: null,
    initialEdges: null,
    isRuntime: false,
  };
}
it("keeps duplicate values distinct and follows only actual pointer writes", () => {
  const tree = sampleTree();
  const first = nodeSnapshot(tree)!;
  const root = tree.nodes.entities.root!;
  root.childrenIds.reverse();
  const second = nodeSnapshot(tree)!;
  expect(first.marks.map((mark) => mark.id)).toEqual(["root", "left", "right"]);
  expect(second.marks.map((mark) => mark.id)).toEqual([
    "root",
    "right",
    "left",
  ]);
  expect(first.edges[0]).toMatchObject({ to: "left", label: "L" });
  expect(second.edges[0]).toMatchObject({ to: "right", label: "L" });
  root.childrenIds.reverse();
  expect(nodeSnapshot(tree)).toEqual(first);
});
it("terminates on cycles and retains temporarily detached nodes", () => {
  const tree = sampleTree();
  tree.nodes.entities.root!.childrenIds = ["root", "right"];
  const snapshot = nodeSnapshot(tree)!;
  expect(snapshot.marks).toHaveLength(3);
  expect(snapshot.edges[0]?.to).toBe("root");
});
it("uses the applied numeric array and falls back on unsupported values", () => {
  const arrays: ArrayDataState = {
    values: {
      argType: ArgumentType.ARRAY,
      order: 0,
      nodes: {
        ids: ["one", "two"],
        entities: {
          one: { id: "one", index: 0, value: 11 },
          two: { id: "two", index: 1, value: 19 },
        },
      },
      initialNodes: null,
      hiddenNodes: { ids: [], entities: {} },
      isRuntime: false,
    },
  };
  const snapshot = arraySnapshot(arrays, "values")!;
  expect(snapshot.marks.map((mark) => mark.value)).toEqual(["11", "19"]);
  arrays.values!.nodes.entities.one!.value = "word";
  expect(arraySnapshot(arrays, "values")).toBeNull();
});
