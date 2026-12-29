import { afterEach, expect, test, vi } from "vitest";

import { traceBudget } from "#/features/sandbox/budget";
import {
  eventSchema,
  type Job,
  type Observation,
  PROTOCOL_VERSION,
  type Reply,
  responseSchema,
} from "#/features/sandbox/protocol";

import { channel } from "./channel";

const job: Job = {
  id: crypto.randomUUID(),
  version: PROTOCOL_VERSION,
  language: "javascript",
  code: "0",
  input: "[]",
  stdin: "",
  entry: "",
};
const step: Observation = {
  kind: "line",
  phase: "after",
  frame: 1,
  line: 1,
  scope: "example",
  value: "{}",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function recorder(trace = true) {
  // Retain every message like a slow consumer. No interpreter or submitted
  // code is needed to exercise the production producer and receiver budgets.
  const messages: Reply[] = [];
  vi.stubGlobal("postMessage", (message: Reply) => messages.push(message));
  const output = channel({ ...job, trace });
  function finish() {
    output.done("42", "[]");
    const accept = traceBudget();
    const events: Observation[] = [];
    let bytes = 0;
    for (const message of messages) {
      const data = responseSchema.parse(message);
      if (data.type !== "batch") continue;
      expect(accept(data)).toBe(true);
      expect(data.start).toBe(events.length);
      expect(data.events.length).toBeLessThanOrEqual(4);
      const size = Buffer.byteLength(JSON.stringify(data));
      expect(size).toBeLessThan(32768);
      bytes += size;
      events.push(...data.events);
    }
    expect(bytes).toBeLessThan(8 * 1024 * 1024);
    expect(messages.at(-1)).toMatchObject({
      type: "done",
      value: "42",
      argumentsAfter: "[]",
    });
    return events;
  }
  return { output, messages, finish };
}

test.each([100, 256, 257, 10_000, 50_000, 1_000_000])(
  "bounded channel accepts only the contiguous prefix of %i attempted observations",
  (attempts) => {
    const { output, messages, finish } = recorder();
    let inspected = 0;
    const event: Observation = {
      ...step,
      get line() {
        return ++inspected;
      },
    };
    output.record(event);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      type: "batch",
      start: 0,
      events: [{ line: 1 }],
    });
    for (let i = 1; i < attempts; i++) output.record(event);
    const events = finish();
    expect(inspected).toBe(Math.min(256, attempts));
    expect(events).toHaveLength(inspected);
    expect(events.at(-1)?.line).toBe(inspected);
    expect(messages.at(-1)).toMatchObject({ limited: attempts > 256 });
  },
);

test("escaped multi-byte events split before 32 KiB and one oversized event cuts without dropping the previous one", () => {
  const { output, messages, finish } = recorder();
  const wide = eventSchema.parse({
    ...step,
    value: "\0".repeat(2000),
    locals: "界".repeat(2000),
  });
  for (let i = 0; i < 5; i++) output.record(wide);
  const oversize = eventSchema.parse({
    ...wide,
    locals: "\0".repeat(2000),
    bindings: Object.fromEntries(
      Array.from({ length: 16 }, (_, index) => [
        "slot" + index,
        "\0".repeat(100),
      ]),
    ),
  });
  output.record(oversize);
  output.record(step);
  expect(output.full).toBe(true);
  expect(finish()).toEqual(Array(5).fill(wide));
  expect(messages.at(-1)).toMatchObject({ limited: true });
});

test("console cutoff counts UTF-8 bytes and blocks later writes without blocking the result", () => {
  const { output, messages, finish } = recorder();
  const log: Observation = {
    kind: "output",
    line: 0,
    scope: "console",
    value: "🌀".repeat(1000),
  };
  const fits = Math.floor(65536 / Buffer.byteLength(JSON.stringify(log)));
  for (let i = 0; i <= fits; i++) output.record(log);
  output.record(step);
  expect(finish()).toEqual(Array(fits).fill(log));
  expect(messages.at(-1)).toMatchObject({ limited: true });
});

test("explicit producer cutoff flushes the last confirmed step and fresh runs have no inherited buffers", () => {
  const first = recorder();
  first.output.record(step);
  first.output.record({ ...step, line: 2 });
  first.output.cut();
  first.output.record({ ...step, line: 3 });
  expect(first.output.full).toBe(true);
  expect(first.finish().map((event) => event.line)).toEqual([1, 2]);
  expect(first.messages.at(-1)).toMatchObject({ limited: true });

  const off = recorder(false);
  off.output.record(step);
  expect(off.finish()).toEqual([]);
  expect(off.messages.at(-1)).toMatchObject({ limited: false });

  const fresh = recorder();
  fresh.output.record(step);
  expect(fresh.finish()).toEqual([step]);
  expect(fresh.messages.at(-1)).toMatchObject({ limited: false });
});
