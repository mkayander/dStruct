// @vitest-environment-options {"url":"http://localhost:3113/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { channel } from "../../../../scripts/runner/channel";
import { position } from "../checkpoints";
import { execute, prepare } from "../client";
import type { Job, Observation } from "../protocol";
import { replay } from "../replay";
import { timeline } from "../timeline";

const runner = "http://127.0.0.1:4174";
const job: Job = {
  id: "0891f829-e816-44a8-a20a-2de37d75c642",
  version: 3,
  language: "javascript",
  code: "function total() { return 12 }",
  entry: "total",
  input: "[]",
  stdin: "",
};
const header = { id: job.id, version: 3 };
const observation: Observation = {
  line: 1,
  scope: "total",
  kind: "return",
  value: "12",
};
const batch = { ...header, type: "batch", start: 0, events: [observation] };
const done = {
  ...header,
  type: "done",
  value: "12",
  argumentsAfter: "[]",
  limited: false,
};
const ready = { type: "ready", version: 3, language: "javascript" };

// Exercise the real frame, origin checks, schema and deadlines. Deliver port
// replies synchronously so even a 256-observation trace needs no real timers.
function start(request = job) {
  const local = {
    close: vi.fn(),
    postMessage: vi.fn(),
    onmessage: null as ((event: MessageEvent) => void) | null,
  };
  const remote = { close: vi.fn() };
  vi.stubGlobal(
    "MessageChannel",
    class {
      port1 = local;
      port2 = remote;
    },
  );
  const controller = new AbortController();
  const output = vi.fn();
  const result = execute(request, controller.signal, output);
  const frame = document.querySelector("iframe")!;
  const child = frame.contentWindow!;
  const send = vi.spyOn(child, "postMessage").mockImplementation(() => {});
  function handshake(data = ready, origin = runner, source = child) {
    window.dispatchEvent(new MessageEvent("message", { source, origin, data }));
  }
  function deliver(data: unknown) {
    local.onmessage!(new MessageEvent("message", { data }));
  }
  return {
    local,
    remote,
    result,
    output,
    frame,
    send,
    handshake,
    deliver,
    controller,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
});

it("hands source to the expected window and origin once, then forwards ordered batches", async () => {
  const run = start();
  run.handshake(ready, location.origin);
  run.handshake(ready, runner, window);
  expect(run.send).not.toHaveBeenCalled();
  run.handshake();
  run.handshake();
  expect(run.send).toHaveBeenCalledExactlyOnceWith(job, runner, [run.remote]);
  run.deliver(batch);
  run.deliver({ ...batch, start: 1 });
  run.deliver(done);
  await expect(run.result).resolves.toEqual({
    value: "12",
    argumentsAfter: "[]",
    limited: false,
  });
  expect(run.output).toHaveBeenCalledTimes(2);
  expect(run.output).toHaveBeenCalledWith([observation]);
  expect(run.frame.isConnected).toBe(false);
  expect(run.local.close).toHaveBeenCalledOnce();
  run.controller.abort();
  expect(run.local.postMessage).not.toHaveBeenCalled();
});

it.each([
  ["a reply for a different run", { ...done, id: crypto.randomUUID() }],
  ["an unknown version", { ...done, version: 2 }],
  ["oversized console text", { ...done, stdout: "a".repeat(2001) }],
  ["unexpected fields", { ...batch, source: "untrusted" }],
  ["an empty batch", { ...batch, events: [] }],
  ["an oversized batch", { ...batch, events: Array(5).fill(observation) }],
  ["a gap", { ...batch, start: 1 }],
  [
    "an end column without a line",
    { ...batch, events: [{ ...observation, endColumn: 1 }] },
  ],
  [
    "a range without a start line",
    { ...batch, events: [{ ...observation, line: 0, endLine: 1 }] },
  ],
  [
    "a span beyond the draft",
    { ...batch, events: [{ ...observation, endLine: 2 }] },
  ],
  [
    "an impossible call site",
    { ...batch, events: [{ ...observation, callLine: 3 }] },
  ],
  [
    "a backwards source range",
    {
      ...batch,
      events: [{ ...observation, column: 4, endLine: 1, endColumn: 1 }],
    },
  ],
  [
    "a column beyond the draft",
    { ...batch, events: [{ ...observation, column: 200 }] },
  ],
  ["an invalid line", { ...batch, events: [{ ...observation, line: -1 }] }],
] as const)("rejects %s without publishing a frame", async (_, reply) => {
  const run = start();
  run.handshake();
  run.deliver(reply);
  await expect(run.result).rejects.toThrow(
    /Invalid runner message|Invalid trace sequence/,
  );
  expect(run.output).not.toHaveBeenCalled();
  expect(run.frame.isConnected).toBe(false);
  expect(run.local.close).toHaveBeenCalledOnce();
});

it("rejects a repeated batch without duplicating playback", async () => {
  const run = start();
  run.handshake();
  run.deliver(batch);
  run.deliver(batch);
  await expect(run.result).rejects.toThrow("Invalid trace sequence");
  expect(run.output).toHaveBeenCalledOnce();
});

it("enforces the cumulative limit even on individually valid batches", async () => {
  const run = start();
  run.handshake();
  for (let start = 0; start < 255; start += 3)
    run.deliver({
      ...batch,
      start,
      events: [observation, observation, observation],
    });
  run.deliver({ ...batch, start: 255, events: [observation, observation] });
  await expect(run.result).rejects.toThrow("Invalid trace sequence");
  expect(run.output).toHaveBeenCalledTimes(85);
});

it("closes both ports without sharing code if bootstrap is incompatible", async () => {
  const run = start();
  run.handshake({ ...ready, version: 0 });
  await expect(run.result).rejects.toThrow("Incompatible runner");
  expect(run.local.close).toHaveBeenCalledOnce();
  expect(run.remote.close).toHaveBeenCalledOnce();
  expect(run.send).not.toHaveBeenCalled();
  expect(run.frame.isConnected).toBe(false);
});

it("never displays unsolicited observations with recording off", async () => {
  const run = start({ ...job, trace: false });
  run.handshake();
  run.deliver(batch);
  await expect(run.result).rejects.toThrow("Invalid trace sequence");
  expect(run.output).not.toHaveBeenCalled();
  expect(run.frame.isConnected).toBe(false);
});

it("drops a late handshake after an app deadline", async () => {
  const run = start();
  vi.advanceTimersByTime(30000);
  await expect(run.result).rejects.toThrow("did not respond");
  run.handshake();
  expect(run.send).not.toHaveBeenCalled();
  expect(run.frame.isConnected).toBe(false);
  expect(run.remote.close).toHaveBeenCalledOnce();
});

it("cancels a transferred job and disarms the deadline immediately", async () => {
  const run = start();
  run.handshake();
  run.controller.abort();
  run.deliver(batch);
  expect(run.output).not.toHaveBeenCalled();
  run.deliver({ ...header, type: "error", message: "Cancelled" });
  await expect(run.result).rejects.toThrow("Stopped");
  expect(run.local.postMessage).toHaveBeenCalledExactlyOnceWith({
    type: "cancel",
  });
  expect(run.frame.isConnected).toBe(false);
  vi.advanceTimersByTime(30000);
  expect(run.local.close).toHaveBeenCalledOnce();
});

it("refuses a different interpreter before transferring any source", async () => {
  const run = start();
  run.handshake({ ...ready, language: "python" });
  await expect(run.result).rejects.toThrow("Incompatible");
  expect(run.send).not.toHaveBeenCalled();
});
it("starts a separate execution watchdog after a slow boot", async () => {
  const run = start();
  vi.advanceTimersByTime(28000);
  run.handshake();
  vi.advanceTimersByTime(5999);
  expect(run.frame.isConnected).toBe(true);
  vi.advanceTimersByTime(1);
  await expect(run.result).rejects.toThrow("timed out");
  run.deliver(batch);
  expect(run.output).not.toHaveBeenCalled();
  expect(run.frame.isConnected).toBe(false);
});

it("rejects UTF-8 envelope overflow and detaches the runner before publishing", async () => {
  const run = start();
  run.handshake();
  run.deliver({
    ...batch,
    events: Array(4).fill({ ...observation, value: "\u0000".repeat(2000) }),
  });
  await expect(run.result).rejects.toThrow("Invalid trace sequence");
  expect(run.output).not.toHaveBeenCalled();
  expect(run.frame.isConnected).toBe(false);
});

it("checks cumulative console bytes across allowed batches", async () => {
  const run = start();
  run.handshake();
  for (let start = 0; start < 12; start++) {
    run.deliver({
      ...batch,
      start,
      events: [{ ...observation, kind: "output", value: "語".repeat(2000) }],
    });
  }
  await expect(run.result).rejects.toThrow("Invalid trace sequence");
  expect(run.output).toHaveBeenCalledTimes(10);
  expect(run.frame.isConnected).toBe(false);
});

it("discards a prepared interpreter when the user aborts or validation fails", async () => {
  for (const cancelled of [true, false]) {
    const prepared = prepare("javascript");
    const controller = new AbortController();
    if (cancelled) controller.abort();
    await expect(
      execute(
        cancelled ? job : { ...job, code: "" },
        controller.signal,
        vi.fn(),
        { prepared },
      ),
    ).rejects.toThrow();
    expect(prepared.available).toBe(false);
    expect(document.querySelector("iframe")).toBeNull();
  }
});

it("does not keep a worker alive if the playback consumer fails", async () => {
  const run = start();
  run.output.mockImplementation(() => {
    throw Error("private input");
  });
  run.handshake();
  run.deliver(batch);
  run.deliver(done);
  await expect(run.result).rejects.toThrow("Could not read the recorded steps");
  expect(run.frame.isConnected).toBe(false);
  expect(run.local.close).toHaveBeenCalledOnce();
});

it("disposes prepared and active jobs on page exit and ignores stale batches", async () => {
  const idle = prepare("python");
  window.dispatchEvent(new Event("pagehide"));
  expect(idle.available).toBe(false);
  const run = start();
  run.handshake();
  window.dispatchEvent(new Event("pagehide"));
  run.deliver(batch);
  await expect(run.result).rejects.toThrow("Stopped");
  expect(run.output).not.toHaveBeenCalled();
  expect(document.querySelector("iframe")).toBeNull();
});

it("forces disposal after 100ms if a busy runtime never acknowledges Stop", async () => {
  const run = start();
  run.handshake();
  run.controller.abort();
  expect(run.frame.isConnected).toBe(true);
  vi.advanceTimersByTime(100);
  await expect(run.result).rejects.toThrow("Stopped");
  run.deliver(done);
  expect(run.frame.isConnected).toBe(false);
  expect(run.local.close).toHaveBeenCalledOnce();
});

// NUL expands to six bytes in JSON. Include a multi-byte character so a
// UTF-16 length check cannot accidentally satisfy these boundary tests.
function payload(bytes: number) {
  const count = Math.floor((bytes - 3) / 6);
  return "語" + "\u0000".repeat(count) + "a".repeat(bytes - 3 - count * 6);
}
function size(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

it.each([0, 1])(
  "checks a four-event envelope at 32 KiB + %i bytes",
  async (extra) => {
    const run = start();
    run.handshake();
    const events = Array.from({ length: 4 }, () => ({
      ...observation,
      value: "",
    }));
    const envelope = { ...batch, events };
    const remaining = 32 * 1024 + extra - size(envelope);
    for (const [index, event] of events.entries())
      event.value = payload(
        Math.floor(remaining / 4) + Number(index < remaining % 4),
      );
    expect(size(envelope)).toBe(32 * 1024 + extra);
    run.deliver(envelope);
    run.deliver(done);
    if (extra) {
      await expect(run.result).rejects.toThrow("Invalid trace sequence");
      expect(run.output).not.toHaveBeenCalled();
    } else {
      await expect(run.result).resolves.toMatchObject({ value: "12" });
      expect(run.output).toHaveBeenCalledWith(events);
    }
  },
);

it.each([0, 1])("checks console totals at 64 KiB + %i bytes", async (extra) => {
  const run = start();
  run.handshake();
  for (let index = 0; index < 8; index++) {
    const event = { ...observation, kind: "output", value: "" };
    const target = 8192 + (index === 7 ? extra : 0);
    event.value = payload(target - size(event));
    expect(size(event)).toBe(target);
    run.deliver({ ...batch, start: index, events: [event] });
  }
  run.deliver(done);
  if (extra) {
    await expect(run.result).rejects.toThrow("Invalid trace sequence");
    expect(run.output).toHaveBeenCalledTimes(7);
  } else {
    await expect(run.result).resolves.toMatchObject({ value: "12" });
    expect(run.output).toHaveBeenCalledTimes(8);
  }
});

it("keeps a capped prefix seekable across batches and isolates the next run", async () => {
  const run = start();
  const received: Observation[] = [];
  run.output.mockImplementation((events: Observation[]) =>
    received.push(...events),
  );
  run.handshake();
  vi.stubGlobal("postMessage", run.deliver);
  const producer = channel(job);
  // A single call flushes immediately. Each later batch begins with a write
  // committing the previous batch's reads.
  const source = Array.from({ length: 256 }, (_, index): Observation => ({
    ...observation,
    frame: 1,
    kind: index ? "line" : "call",
    phase: index ? "after" : "enter",
    value: JSON.stringify({
      $id: 1,
      kind: "object",
      fields: { total: Math.ceil(index / 4) },
      more: false,
    }),
    bindings: { total: "1:total" },
  }));
  producer.record(source[0]!);
  expect(received).toEqual([source[0]]);
  for (const event of source.slice(1)) producer.record(event);
  producer.record(observation);
  producer.done("125250", "[]");
  expect(received).toEqual(source);
  await expect(run.result).resolves.toMatchObject({
    value: "125250",
    limited: true,
  });
  const trace = timeline(received);
  for (let index = 5; index < source.length; index += 4) {
    const group = position(trace.checkpoints, index - 1, false);
    expect(group.start).toBe(index - 3);
    expect(group.target(group.current)).toBe(index);
    expect(trace.steps[index]).toEqual(
      replay(source.slice(0, index + 1)).at(-1),
    );
  }
  expect(trace.steps.at(-1)?.event).toEqual(source.at(-1));
  const id = "0891f829-e816-44a8-a20a-2de37d75c643";
  const retry = start({ ...job, id });
  retry.handshake();
  run.deliver(batch);
  expect(received).toHaveLength(256);
  retry.deliver({ ...batch, id });
  retry.deliver({ ...done, id });
  await expect(retry.result).resolves.toMatchObject({
    value: "12",
    limited: false,
  });
  expect(retry.output).toHaveBeenCalledExactlyOnceWith(batch.events);
});
