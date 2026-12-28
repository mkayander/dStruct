import { expectedInversion, matchesExpectedSequence } from "./checkResult";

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
