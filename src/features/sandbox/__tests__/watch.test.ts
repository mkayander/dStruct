import { describe, expect, it } from "vitest";

import { requestSchema, responseSchema } from "../protocol";
import { display, inspect, visual } from "../watch";

const common = { id: "75defb4c-8537-484d-8a50-f707e4bebbc1", version: 3 };
const values = { $id: 2, kind: "list", fields: { 0: 7, 1: 3 }, more: false };
describe("guest trace", () => {
  it("rejects unknown fields, oversized batches, input and protocol drift", () => {
    const job = {
      ...common,
      language: "javascript",
      code: "function sum(){}",
      entry: "sum",
      input: "[]",
      stdin: "",
    };
    expect(requestSchema.safeParse(job).success).toBe(true);
    for (const patch of [
      { version: 2 },
      { entry: "invalid path" },
      { input: " ".repeat(8193) },
      { token: "unexpected" },
    ]) {
      expect(requestSchema.safeParse({ ...job, ...patch }).success).toBe(false);
    }
    const step = { kind: "line", value: "[]", line: 2, scope: "sum" };
    const batch = { ...common, type: "batch", start: 0, events: [step] };
    expect(responseSchema.safeParse(batch).success).toBe(true);
    expect(
      responseSchema.safeParse({ ...batch, events: Array(5).fill(step) })
        .success,
    ).toBe(false);
  });
  it("marks truncation by either the interpreter or the text preview", () => {
    const sixteen = Array.from({ length: 16 }, (_, index) => index);
    const complete = { ...values, fields: { ...sixteen } };
    expect(display(complete)).toBe("[" + sixteen.join(", ") + "]");
    const abbreviated = "[" + sixteen.join(", ") + ", …]";
    expect(display({ ...complete, more: true })).toBe(abbreviated);
    expect(display({ ...values, fields: { ...sixteen, 16: 42 } })).toBe(
      abbreviated,
    );
    expect(display({ ...values, more: true })).toBe("[7, 3, …]");
  });
  it("shows references without following cycles and avoids drawing partial lists", () => {
    const locals = inspect(
      JSON.stringify({
        $id: 1,
        kind: "object",
        fields: { items: values, alias: { $ref: 2 } },
      }),
    );
    expect(locals.map((item) => item.text)).toEqual(["[7, 3]", "↩ #2"]);
    expect(visual(locals[0]?.value)?.marks.map((item) => item.value)).toEqual([
      "7",
      "3",
    ]);
    expect(visual({ ...values, more: true })).toBeNull();
    expect(visual({ ...values, fields: { 0: "5" } })?.kind).toBe("list");
    expect(display({ $cut: true })).toBe("…");
  });
});
