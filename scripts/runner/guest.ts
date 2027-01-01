// Compiled to text by assets.mjs. Only QuickJS evaluates this module.
// Never import this file into the worker or app.
import { PriorityQueue } from "@datastructures-js/priority-queue";
import { Queue } from "@datastructures-js/queue";

import type { Observation } from "../../src/features/sandbox/protocol";

function encoder() {
  const ids = new WeakMap<object, number>();
  let nextId = 0;
  return function encode(value: unknown) {
    const seen = new Set<object>();
    let budget = 80;
    function visit(item: unknown, depth: number): unknown {
      if (--budget < 0 || depth > 5) return { $cut: true };
      if (typeof item === "string")
        return item.length <= 180 ? item : { $cut: true };
      if (
        item === null ||
        typeof item === "boolean" ||
        (typeof item === "number" &&
          Number.isFinite(item) &&
          !Object.is(item, -0))
      )
        return item;
      if (typeof item === "number" && Object.is(item, -0))
        return { $type: "number", value: "-0" };
      if (typeof item !== "object")
        return {
          $type: typeof item,
          value:
            typeof item === "function"
              ? "function"
              : String(item).slice(0, 100),
        };
      const id = ids.get(item) ?? ++nextId;
      ids.set(item, id);
      if (seen.has(item)) return { $ref: id };
      seen.add(item);
      const fields: Record<string, unknown> = Object.create(null);
      if (
        Object.getPrototypeOf(item) === Map.prototype ||
        Object.getPrototypeOf(item) === Set.prototype
      ) {
        let index = 0;
        const map = Object.getPrototypeOf(item) === Map.prototype;
        const entries = map
          ? Map.prototype.entries.call(item)
          : Set.prototype.values.call(item);
        for (const entry of entries) {
          if (index >= 16 || budget < 1) break;
          // Map iteration creates temporary pairs. Give those rows stable
          // synthetic keys so an unchanged map is not reported as mutated.
          if (map) {
            const pair = entry as [unknown, unknown];
            fields[index] = {
              $id: -(id * 16 + index),
              kind: "array",
              more: false,
              fields: {
                0: visit(pair[0], depth + 1),
                1: visit(pair[1], depth + 1),
              },
            };
          } else fields[index] = visit(entry, depth + 1);
          index++;
        }
        return {
          $id: id,
          kind: map ? "map" : "set",
          fields,
          more:
            Object.getOwnPropertyDescriptor(
              map ? Map.prototype : Set.prototype,
              "size",
            )?.get?.call(item) > index,
        };
      }
      const limit = Array.isArray(item) || ArrayBuffer.isView(item) ? 60 : 16;
      let count = 0;
      for (const key in item) {
        if (!Object.hasOwn(item, key)) continue;
        if (key.length > 80) {
          count = limit + 1;
          break;
        }
        if (++count > limit || budget < 1) break;
        const desc = Object.getOwnPropertyDescriptor(item, key);
        fields[key.slice(0, 80)] =
          desc && "value" in desc
            ? visit(desc.value, depth + 1)
            : { $accessor: true };
      }
      return {
        $id: id,
        kind:
          Array.isArray(item) || ArrayBuffer.isView(item) ? "array" : "object",
        fields,
        more:
          count > limit ||
          budget < 1 ||
          (Array.isArray(item) && item.length !== count),
      };
    }
    try {
      const text = JSON.stringify(visit(value, 0));
      return text.length > 1999 ? '{"$cut":true}' : text;
    } catch {
      return '{"$cut":true}';
    }
  };
}

// Only format the encoder's bounded data, never the guest's object. In
// particular, logging a record must not call its getters or toString.
function preview(value: unknown): string {
  if (value === null || typeof value !== "object") return String(value);
  if ("$type" in value && "value" in value) return String(value.value);
  if ("$accessor" in value) return "[Getter]";
  if ("$ref" in value) return "↩ #" + value.$ref;
  if (!("fields" in value) || !value.fields || typeof value.fields !== "object")
    return "…";
  const list = "kind" in value && value.kind === "array";
  const parts = Object.entries(value.fields).map(
    ([key, item]) => (list ? "" : key + " = ") + preview(item),
  );
  if ("more" in value && value.more) parts.push("…");
  return (list ? "[" : "{") + parts.join(", ") + (list ? "]" : "}");
}

type Plan = {
  source: string;
  hook: string;
  input: string;
  stdin: string;
  entry: string;
  trace: boolean;
  helpers: boolean;
  pip?: "grid" | "flood";
};
export async function run(plan: Plan, emit: (event: string) => boolean) {
  const stringify = JSON.stringify;
  try {
    const args = JSON.parse(plan.input);
    if (!Array.isArray(args)) throw Error("Arguments must be a JSON array.");
    const encode = encoder();
    // Pip records actual input accesses only. Keep the statement probes
    // for attribution but skip ordinary snapshots, console and readers.
    observe.recording = plan.trace && !plan.pip;
    function record(event: Observation) {
      if (observe.recording) observe.recording = emit(stringify(event));
    }
    type Span = [number, number, number, number];
    type Readers = [string, string, () => unknown][];
    type Activation = { id: number; span: Span };
    const stack: Activation[] = [];
    let reading = Boolean(plan.trace && plan.pip);
    const descriptor = Object.getOwnPropertyDescriptor;
    const get = Reflect.get;
    function access(row: number, column: number) {
      const current = stack.at(-1);
      reading = emit(
        stringify({
          kind: "highlight",
          scope: "pip",
          line: current?.span[0] ?? 0,
          value: stringify([row, column]),
        }),
      );
    }
    // Proxy the input rows once, preserving identity across aliases. The
    // original dimensions exclude appended scratch space and absent cells.
    if (reading && plan.pip === "grid" && Array.isArray(args[0])) {
      const grid = args[0];
      grid.forEach((cells: unknown, row: number) => {
        if (!Array.isArray(cells) || !cells.every(Number.isFinite)) return;
        const width = cells.length;
        grid[row] = new Proxy(cells, {
          get(target, key, receiver) {
            const value = get(target, key, receiver);
            if (
              reading &&
              typeof key === "string" &&
              /^(0|[1-9]\d*)$/.test(key) &&
              Number(key) < width &&
              descriptor(target, key)
            )
              access(row, Number(key));
            return value;
          },
        });
      });
    }
    if (reading && plan.pip === "flood" && Array.isArray(args[2])) {
      const [rows, columns, schedule] = args;
      const original = new WeakSet(schedule.filter(Array.isArray));
      args[2] = new Proxy(schedule, {
        get(target, key, receiver) {
          const pair = get(target, key, receiver);
          if (
            reading &&
            typeof key === "string" &&
            /^(0|[1-9]\d*)$/.test(key) &&
            original.has(pair)
          ) {
            const row = descriptor(pair, "0")?.value;
            const column = descriptor(pair, "1")?.value;
            if (
              Number.isInteger(row) &&
              row >= 1 &&
              row <= rows &&
              Number.isInteger(column) &&
              column >= 1 &&
              column <= columns
            )
              access(row - 1, column - 1);
          }
          return pair;
        },
      });
    }
    let sequence = 0;
    function observe(title: string, initial: Span) {
      const parent = stack.at(-1);
      const frame = { id: ++sequence, span: initial };
      stack.push(frame);
      const header = {
        scope: title.slice(0, 100),
        frame: frame.id,
        parent: parent?.id,
        callLine: parent?.span[0],
      };
      function location([line, column, endLine, endColumn]: Span) {
        return { ...header, line, column, endLine, endColumn };
      }
      let failure: string | undefined;
      function describe(error: unknown) {
        try {
          if (typeof error === "object" && error !== null) {
            const message = Object.getOwnPropertyDescriptor(error, "message");
            if (
              message &&
              "value" in message &&
              typeof message.value === "string"
            )
              return encode(message.value.slice(0, 180));
          }
          if (error !== undefined) return encode(error);
        } catch {
          // A revoked proxy is opaque.
        }
        return stringify({ $cut: true });
      }
      let result: unknown;
      let returned: Span | undefined;
      let last = "";
      let pending: Readers = [];
      let iteration = 0;
      function capture(
        readers: Readers,
        phase: "enter" | "after" | "throw" | "unwind",
        onlyChanges = false,
        error?: string,
      ) {
        if (!observe.recording) return;
        const values: Record<string, unknown> = Object.create(null);
        const bindings: Record<string, string> = Object.create(null);
        for (const [name, id, read] of readers) {
          try {
            values[name] = read();
            bindings[name] = id;
          } catch {
            // Lexical binding still uninitialized, e.g. this before super().
          }
        }
        const value = encode(values);
        if (phase === "throw" || phase === "unwind") {
          record({
            ...location(frame.span),
            kind: "exception",
            phase,
            value: error ?? "",
            locals: value,
            bindings,
          });
          return;
        }
        // Ignore the ephemeral ID of the outer locals dictionary only.
        const fingerprint =
          value.slice(value.indexOf(",")) + stringify(bindings);
        if (!onlyChanges || fingerprint !== last)
          record({
            ...location(frame.span),
            kind: phase === "enter" ? "call" : "line",
            phase,
            value,
            bindings,
          });
        last = fingerprint;
      }
      return {
        id: frame.id,
        iteration() {
          return ++iteration;
        },
        cleanup() {
          const saved = frame.span;
          const readers = pending;
          // A break or continue in finally can cancel a pending return.
          // Restore it only if the finalizer itself completes normally.
          const savedReturn = returned;
          const savedResult = result;
          returned = undefined;
          result = undefined;
          return () => {
            returned = savedReturn;
            result = savedResult;
            frame.span = saved;
            pending = readers;
          };
        },
        call(readers: Readers) {
          capture(readers, "enter");
        },
        at(span: Span, readers: Readers) {
          frame.span = span;
          pending = readers;
        },
        after() {
          capture(pending, "after");
        },
        test(value: unknown) {
          capture(pending, "after", true);
          return value;
        },
        returned(value: unknown) {
          capture(pending, "after", true);
          result = value;
          returned = frame.span;
          return value;
        },
        caught(error?: unknown) {
          if (observe.recording)
            capture(pending, "throw", false, describe(error));
        },
        failed(error: unknown) {
          if (observe.recording) failure = describe(error);
        },
        leave() {
          stack.pop();
          if (!observe.recording) return;
          // Finish after finally, which can replace either a return or throw.
          if (failure !== undefined) capture(pending, "unwind", false, failure);
          else
            record({
              ...location(returned ?? frame.span),
              kind: "return",
              phase: "return",
              value: encode(result),
            });
        },
      };
    }
    if (plan.helpers) {
      // These prototypes and globals belong only to this disposable QuickJS
      // context. No browser objects or legacy application proxies are exposed.
      function highlight(
        items: unknown,
        scope: string,
        details: Record<string, unknown>,
      ) {
        if (!observe.recording) return;
        record({
          kind: "highlight",
          scope,
          line: 0,
          value: encode({ items, ...details }),
        });
      }
      for (const prototype of [
        Array.prototype,
        String.prototype,
        Map.prototype,
      ]) {
        Object.defineProperties(prototype, {
          setColor: {
            configurable: true,
            writable: true,
            value: function (this: unknown, index: unknown, color: unknown) {
              highlight(this, "setColor", { index, color });
            },
          },
          setColorMap: {
            configurable: true,
            writable: true,
            value: function (this: unknown, colors: unknown) {
              highlight(this, "setColorMap", { colors });
            },
          },
        });
      }
      Object.assign(globalThis, { PriorityQueue, Queue, ArrayProxy: Array });
    }
    const lines = plan.stdin.split("\n");
    let stdout = "";
    let truncated = false;
    const parse = JSON.parse;
    function write(text: string) {
      if (truncated) return;
      const available = 2000 - stdout.length;
      stdout += text.slice(0, available);
      if (text.length > available) {
        stdout = stdout.slice(0, 1999).replace(/[\uD800-\uDBFF]$/, "") + "…";
        truncated = true;
      }
    }
    const log = (...values: unknown[]) => {
      if (!plan.trace) {
        for (let i = 0; i < values.length && !truncated; i++) {
          if (i) write(" ");
          if (truncated) break;
          const item = values[i];
          write(typeof item === "string" ? item : preview(parse(encode(item))));
        }
        write("\n");
        return;
      }
      if (observe.recording)
        record({
          kind: "output",
          line: 0,
          scope: "console",
          value: encode(values),
        });
    };
    // This constructor belongs to the guest VM. It sees no host globals.
    // Keep helpers in an outer lexical scope so a script can shadow them.
    // Its own function starts with the original directives and no arguments.
    const compile = new Function(
      plan.hook,
      "console",
      "readLine",
      "return (function(){\n" + plan.source + "\n})();",
    );
    const fn = compile(
      observe,
      { log, warn: log, error: log },
      () => lines.shift() ?? "",
    );
    if (plan.entry && typeof fn !== "function")
      throw Error("Expected an entry function.");
    // A script can return its callback through any control-flow path.
    // The compiled body has no implicit completion value.
    const result = typeof fn === "function" ? await fn(...args) : await fn;
    reading = false;
    const value = encoder()(result);

    return stringify({
      value,
      argumentsAfter: encoder()(args),
      stdout: stdout || undefined,
    });
  } catch (error) {
    return stringify({ error: String(error).slice(0, 900) });
  }
}
