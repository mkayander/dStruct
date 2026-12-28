import { expect, it } from "vitest";

import { choices, mapGraph, type Mapping } from "../mapping";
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
