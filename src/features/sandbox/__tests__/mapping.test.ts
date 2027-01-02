import { expect, it } from "vitest";

import {
  choices,
  graphView,
  mapGraph,
  type Mapping,
  predecessorView,
} from "../mapping";
import { inspect } from "../watch";

let id = 0;
function node(fields: Record<string, unknown>, kind = "object") {
  return { $id: ++id, fields, kind, more: false };
}
function list(...items: unknown[]) {
  return node({ ...items }, "list");
}
const first = node({ key: "A", links: list(node({ to: "B", cost: 0 })) });
const second = node({ key: "B", links: list(node({ to: "C", cost: 2 })) });
const third = node({ key: "C", links: list(node({ to: "A", cost: 5 })) });
const records = list(first, second, third);
const mapping: Mapping = {
  version: 1,
  id: "key",
  links: "links",
  to: "to",
  weight: "cost",
};
it("previews an observed cycle, preserves zero costs and keeps layout on reorder", () => {
  expect(choices(records)).toEqual({
    ids: ["key"],
    lists: ["links"],
    targets: ["to", "cost"],
    weights: ["cost"],
  });
  const result = mapGraph(records, mapping);
  expect(result.summary).toEqual(["A → B · 0", "B → C · 2", "C → A · 5"]);
  expect(result.snapshot?.marks).toEqual(
    mapGraph(list(second, third, first), mapping).snapshot?.marks,
  );
});
it("never guesses missing fields, destinations, IDs or partial captures", () => {
  for (const bad of [
    { ...records, more: true },
    list(first, first),
    list(first),
    list(node({ key: "X", links: list(node({ to: "X", cost: 2 })) })),
  ])
    expect(mapGraph(bad, mapping).error).toBeTruthy();
  for (const key of ["links", "id", "weight", "to"])
    expect(
      mapGraph(records, { ...mapping, [key]: "constructor" }).error,
    ).toBeTruthy();
});
it("resolves aliases without following cycles or crossing observations", () => {
  const alias = { $ref: records.$id };
  const view = inspect(JSON.stringify(node({ records, alias })));
  expect(view[1]?.value).toBe(view[0]?.value);
  expect(inspect(JSON.stringify(node({ alias })))[0]?.value).toEqual(alias);
});

it("projects only observed predecessor edges and clears the overlay on rewind", () => {
  const graph = graphView(
    list(list(list(1, 0)), list(), list(0)),
    "adjacency",
  )!;
  const active = predecessorView(graph, list(2, 0, -1));
  expect(active?.summary).toEqual(["2 → 0", "0 → 1"]);
  expect(
    active?.snapshot.edges.find((edge) => edge.label === "0")?.highlighted,
  ).toBe(true);
  expect(predecessorView(graph, list(-1, -1, -1))?.summary).toEqual([]);
  expect(graph.edges.some((edge) => edge.highlighted)).toBe(false);
  for (const invalid of [
    list(1, 0, -1),
    list("2", 0, null),
    list(2, 0),
    { ...list(2, 0, null), more: true },
    node({ missing: 1 }),
  ])
    expect(predecessorView(graph, invalid)).toBeUndefined();
  expect(
    predecessorView(
      graphView(list(list(), list(), list(0)), "adjacency")!,
      list(2, 0, -1),
    ),
  ).toBeUndefined();
});
it("distinguishes reciprocal directed roads when overlaying a keyed table", () => {
  const reverse = node({ key: "B", links: list(node({ to: "A", cost: 1 })) });
  const graph = mapGraph(list(first, reverse), mapping).snapshot!;
  const overlay = predecessorView(graph, node({ A: "B" }, "dict"));
  expect(overlay?.summary).toEqual(["B → A"]);
  expect(overlay?.snapshot.edges.map((edge) => edge.highlighted)).toEqual([
    false,
    true,
  ]);
});
it.each([8, 50, 500])(
  "keeps the graph renderer bounded for %i rows",
  (size) => {
    const graph = graphView(
      list(...Array.from({ length: size }, () => list())),
      "adjacency",
    );
    expect(graph?.marks.length ?? 0).toBe(size === 8 ? 8 : 0);
  },
);

it("maps identical directed cycles with renamed tables, changed roots and aliases", () => {
  const paths = list(list(list(1, 0)), list(list(2, 2)), list(list(0, 5)));
  const graph = graphView(paths, "adjacency")!;
  const edges = graphView(
    list(list(0, 1, 0), list(1, 2, 2), list(2, 0, 5)),
    "edges",
  )!;
  expect(edges.marks).toEqual(graph.marks);
  expect(edges.edges).toEqual(graph.edges);
  const previous = list(null, 0, 1);
  const [_, alias] = inspect(
    JSON.stringify(node({ previous, other: { $ref: previous.$id } })),
  );
  expect(predecessorView(graph, alias?.value)?.summary).toEqual([
    "0 → 1",
    "1 → 2",
  ]);
  expect(predecessorView(graph, list(2, 0, null))?.summary).toEqual([
    "2 → 0",
    "0 → 1",
  ]);
  expect(
    predecessorView(
      graphView(list(list(1), list(), list(0)), "adjacency")!,
      alias?.value,
    ),
  ).toBeUndefined();
});
it.each([8, 50, 500])(
  "limits sparse and dense directed layouts at %i vertices",
  (size) => {
    const vertices = Array.from({ length: size }, (_, index) => index);
    for (const degree of [1, 5]) {
      const rows = vertices.map((index) =>
        list(
          ...vertices
            .slice(0, degree)
            .map((offset) => (index + offset + 1) % size),
        ),
      );
      const graph = graphView(list(...rows), "adjacency");
      if (size === 8 && degree === 1) expect(graph?.edges).toHaveLength(8);
      else expect(graph).toBeNull();
    }
  },
);
