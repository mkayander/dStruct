import { expect, it } from "vitest";

import { CallstackHelper } from "#/features/callstack/model/callstackSlice";

import { getRuntimeMap } from "./mapStructure";

it("seeds duplicate keys once and preserves the previous value and identity on replacement", () => {
  const log = new CallstackHelper();
  const TrackedMap = getRuntimeMap(log);
  const map = new TrackedMap([
    ["A", 1],
    ["B", 2],
    ["A", 3],
  ]);
  expect([...map]).toEqual([
    ["A", 3],
    ["B", 2],
  ]);
  expect(log.frames).toHaveLength(1);
  const first = log.frames[0]!;
  if (first.name !== "addArray") throw Error("missing map");
  const nodeId = first.args.arrayData!.ids[0];
  expect(map.set("A", 6)).toBe(map);
  expect(log.frames.at(-1)).toMatchObject({
    name: "setVal",
    nodeId,
    prevArgs: { value: 3 },
  });
  map.delete("A");
  map.set("A", 0);
  expect(log.frames.at(-1)).toMatchObject({
    name: "addArrayItem",
    args: { index: 2, key: "A" },
  });
  expect(() => structuredClone(log.frames)).not.toThrow();
});
