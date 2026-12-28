import {
  expectedInversion,
  matchesExpectedSequence,
  reviewedExpectation,
} from "./checkResult";

it("compares the two worker display formats on reviewed tree inputs", () => {
  const expected = expectedInversion([1, 2, 3, 4, 5, 6, 7])!;
  expect(matchesExpectedSequence("Binary Tree [1,3,2,7,6,5,4]", expected)).toBe(
    true,
  );
  expect(matchesExpectedSequence("[1, 3, 2, 7, 6, 5, 4]", expected)).toBe(true);
  expect(matchesExpectedSequence("[1,2,3,5,4,7,6]", expected)).toBe(false);
  expect(matchesExpectedSequence("Ref to #0", expected)).toBe(false);
  expect(expectedInversion([0, 2, 3])).toBeUndefined();
});

it("limits unordered matches to the Two Sum edition and rejects cycles", () => {
  expect(
    matchesExpectedSequence("[1, 0]", "[0,1]", "practice-v1-two-sum"),
  ).toBe(true);
  expect(matchesExpectedSequence("[1, 0]", "[0,1]")).toBe(false);
  expect(
    matchesExpectedSequence("[0, 0]", "[0,1]", "practice-v1-two-sum"),
  ).toBe(false);
  expect(
    matchesExpectedSequence(
      "3 -> 2 -> 1",
      "[3,2,1]",
      "practice-v1-reverse-linked-list",
    ),
  ).toBe(true);
  expect(
    matchesExpectedSequence(
      "[3 -> 2 -> [cycle]]",
      "[3,2,1]",
      "practice-v1-reverse-linked-list",
    ),
  ).toBe(false);
  expect(
    matchesExpectedSequence("False", "false", "practice-v1-same-tree"),
  ).toBe(true);
  expect(reviewedExpectation("practice-v1-two-sum", [], {})).toBeUndefined();
});
