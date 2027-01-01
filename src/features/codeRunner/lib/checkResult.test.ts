import {
  compareResult,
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
  expect(expectedInversion([1, 2, 3, 4, null, 6, 7])).toBe(
    "[1,3,2,7,6,null,4]",
  );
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

it("reports the first changed slot with nulls, missing nodes, extra nodes and malformed output", () => {
  const expected = "[1,null,2,null,3]";
  for (const result of ["Binary Tree [1,2,null,3]", "[1, 2, null, 3]"]) {
    expect(compareResult(result, expected)).toEqual({
      matches: false,
      difference: { index: 1, expected: "null", actual: "2" },
    });
  }
  expect(compareResult("[1,null,2,null]", expected).difference).toEqual({
    index: 4,
    expected: "3",
    actual: undefined,
  });
  expect(compareResult("[1,2,3]", "[1,2]").difference).toEqual({
    index: 2,
    expected: undefined,
    actual: "3",
  });
  expect(
    compareResult("[3 -> 1 -> 2]", "[3,2,1]", "practice-v1-reverse-linked-list")
      .difference,
  ).toEqual({ index: 1, expected: "2", actual: "1" });
  for (const bad of ["[1,2,", "Ref to #0", "undefined", "false"])
    expect(compareResult(bad, expected)).toEqual({ matches: false });
  expect(compareResult("[1,1]", "[0,1]", "practice-v1-two-sum")).toEqual({
    matches: false,
  });
});

it("checks both displays of the reviewed prefix answer", () => {
  const expected = JSON.stringify("run in snow rain");
  for (const display of ["run in snow rain", "'run in snow rain'"]) {
    expect(matchesExpectedSequence(display, expected, "studio-prefix-v1")).toBe(
      true,
    );
  }
  expect(
    matchesExpectedSequence(
      "runner in snow rain",
      expected,
      "studio-prefix-v1",
    ),
  ).toBe(false);
});

it("rejects a target count, an unreversed suffix and a row sum as solutions", () => {
  expect(matchesExpectedSequence("0", "[0,1]", "practice-v1-two-sum")).toBe(
    false,
  );
  expect(
    matchesExpectedSequence(
      "2 -> 3",
      "[3,2,1]",
      "practice-v1-reverse-linked-list",
    ),
  ).toBe(false);
  expect(
    matchesExpectedSequence(
      "[1,1]",
      "2",
      "practice-v1-shortest-path-in-binary-matrix",
    ),
  ).toBe(false);
});
