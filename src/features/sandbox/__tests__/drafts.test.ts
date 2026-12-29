import { expect, it } from "vitest";

import { initial, persist, remember, restore } from "../drafts";

it("keeps local edits in memory and separates saved copies by account and language", () => {
  localStorage.clear();
  const local = {
    ...initial.javascript,
    code: "function original() {return false}",
    input: "[0]",
  };
  remember(null, "javascript", local);
  expect(localStorage.length).toBe(0);
  expect(restore(null, "javascript")).toEqual(local);
  expect(restore(null, "python")).toBe(initial.python);
  expect(restore("viewer", "javascript")).toBe(initial.javascript);
  expect(persist("viewer", "javascript", local)).toBe(true);
  expect(restore("viewer", "javascript")).toMatchObject(local);
  expect(restore("other", "javascript")).toBe(initial.javascript);
  expect(persist("viewer", "javascript")).toBe(true);
  expect(restore("viewer", "javascript")).toBe(initial.javascript);
});
it("never restores unknown data or execution settings from browser storage", () => {
  const key = 'dstruct:draft:v1:["account","sandbox","python"]';
  localStorage.setItem(
    key,
    JSON.stringify({ ...initial.python, code: "x".repeat(32769) }),
  );
  expect(restore("account", "python")).toBe(initial.python);
  localStorage.setItem(
    key,
    JSON.stringify({ ...initial.python, trace: true, run: true }),
  );
  expect(restore("account", "python")).not.toHaveProperty("run");
  localStorage.removeItem(key);
});
