import { dailyTarget } from "./dailyTarget";

it("only offers exact editions or named related exercises for explicit identities", () => {
  expect(dailyTarget("two-sum")?.kind).toBe("exact");
  expect(dailyTarget("two-sum-ii-input-array-is-sorted")).toMatchObject({
    kind: "related",
    target: { title: "Two Sum" },
  });
  expect(dailyTarget("two-sum-iii")).toBeNull();
  expect(dailyTarget("")).toBeNull();
});
