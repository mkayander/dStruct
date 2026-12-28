import { lessonCode, lessonLine } from "./lesson";

it("only points to the original early return in each reviewed source", () => {
  expect(lessonLine(lessonCode.javascript)).toBe(5);
  expect(lessonLine(lessonCode.python)).toBe(6);
  expect(lessonLine("// edited\n" + lessonCode.javascript)).toBeUndefined();
  expect(lessonLine(null)).toBeUndefined();
});
