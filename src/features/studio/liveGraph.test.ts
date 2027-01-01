import { expect, it } from "vitest";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { generateArrayData } from "#/entities/dataStructures/array/lib/generateArrayData";
import { arrayStructureSlice } from "#/entities/dataStructures/array/model/arraySlice";

import { graphExamples, graphInputs } from "./graphExamples";
import { liveGraph } from "./liveGraph";

function values(roads: string[], parent: string[]) {
  return Object.entries({ roads, parent }).reduce(
    (state, [name, items]) =>
      arrayStructureSlice.reducer(
        state,
        arrayStructureSlice.actions.create({
          name,
          data: {
            argType: ArgumentType.ARRAY,
            nodes: generateArrayData(items),
          },
        }),
      ),
    arrayStructureSlice.getInitialState(),
  );
}

it("only illuminates recorded predecessors and a matching returned route, even when it is more expensive", () => {
  const example = graphExamples[2];
  const { roads, parent, trace, expected } = graphInputs(example);
  const initial = values(roads, parent);
  expect(
    liveGraph(example, initial, undefined, 0, expected)?.snapshot.network?.path,
  ).toEqual([]);
  parent[trace.vertices.indexOf("A")] = "S";
  parent[trace.vertices.indexOf("T")] = "A";
  const changed = values(roads, parent);
  const view = liveGraph(example, changed, undefined, 7, "10 · S → A → T")!;
  expect(view.detail).toBe("S → A → T");
  expect(view.snapshot.network?.path).toEqual(["S", "A", "T"]);
  expect(
    view.snapshot.edges
      .filter((item) => item.highlighted)
      .map((item) => item.from),
  ).toEqual(["S", "A"]);
  expect(
    liveGraph(example, changed, undefined, 7, expected)?.snapshot.network?.path,
  ).toEqual([]);
  expect(
    liveGraph(example, initial, undefined, 0, null)?.snapshot.edges.some(
      (item) => item.highlighted,
    ),
  ).toBe(false);
  expect(
    liveGraph(
      example,
      values(
        roads.filter((item) => item !== "A T 9"),
        parent,
      ),
      undefined,
      9,
      null,
    ),
  ).toBeNull();
});
