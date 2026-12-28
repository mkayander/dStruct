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
    let budget = 64;
    function visit(item: unknown, depth: number): unknown {
      if (--budget < 0 || depth > 5) return { $cut: true };
      if (typeof item === "string")
        return item.length <= 180 ? item : { $cut: true };
      if (
        item === null ||
        typeof item === "boolean" ||
        (typeof item === "number" && Number.isFinite(item))
      )
        return item;
      if (typeof item !== "object")
        return {
          $type: typeof item,
          value:
            typeof item === "function"
              ? "function"
              : String(item).slice(0, 100),
        };
      if (!ids.has(item)) ids.set(item, ++nextId);
      const id = ids.get(item);
      if (seen.has(item)) return { $ref: id };
      seen.add(item);
      const fields: Record<string, unknown> = Object.create(null);
      if (
        Object.getPrototypeOf(item) === Map.prototype ||
        Object.getPrototypeOf(item) === Set.prototype
      ) {
        let index = 0;
        for (const entry of item as Map<unknown, unknown> | Set<unknown>) {
          if (index >= 16 || budget < 1) break;
          fields[index++] = visit(entry, depth + 1);
        }
        return {
          $id: id,
          kind: item instanceof Map ? "map" : "set",
          fields,
          more: (item as Map<unknown, unknown> | Set<unknown>).size > index,
        };
      }
      let count = 0;
      for (const key in item) {
        if (!Object.hasOwn(item, key)) continue;
        if (++count > 16 || budget < 1) break;
        const desc = Object.getOwnPropertyDescriptor(item, key);
        fields[key.slice(0, 80)] =
          desc && "value" in desc
            ? visit(desc.value, depth + 1)
            : { $accessor: true };
      }
      return {
        $id: id,
        kind: Array.isArray(item) ? "array" : "object",
        fields,
        more:
          count > 16 ||
          budget < 1 ||
          (Array.isArray(item) && item.length !== count),
      };
    }
    const text = JSON.stringify(visit(value, 0));
    return text.length > 1999 ? '{"$cut":true}' : text;
  };
}

type Plan = {
  source: string;
  hook: string;
  invoke: boolean;
  input: string;
  stdin: string;
  entry: string;
  trace: boolean;
  helpers: boolean;
};
export async function run(plan: Plan, emit: (event: string) => boolean) {
  const stringify = JSON.stringify;
  try {
    const args = JSON.parse(plan.input);
    if (!Array.isArray(args)) throw Error("Arguments must be a JSON array.");
    const encode = encoder();
    let recording = plan.trace;
    function record(event: Observation) {
      if (recording) recording = emit(stringify(event));
    }
    function observe(
      line: number,
      scope: string,
      bindings: Record<string, () => unknown>,
    ) {
      if (!recording) return;
      const values: Record<string, unknown> = Object.create(null);
      for (const [name, get] of Object.entries(bindings)) {
        try {
          values[name] = get();
        } catch {
          continue;
        }
      }
      record({
        kind: "line",
        line,
        scope: scope.slice(0, 100),
        value: encode(values),
      });
    }
    if (plan.helpers) {
      // These prototypes and globals belong only to this disposable QuickJS
      // context. No browser objects or legacy application proxies are exposed.
      function highlight(
        items: unknown,
        scope: string,
        details: Record<string, unknown>,
      ) {
        if (!recording) return;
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
    const log = (...values: unknown[]) => {
      if (recording)
        record({
          kind: "output",
          line: 0,
          scope: "console",
          value: encode(values),
        });
    };
    // This constructor belongs to the guest VM. It sees no host globals.
    const compile = new Function(plan.hook, "console", "readLine", plan.source);
    const fn = compile(
      observe,
      { log, warn: log, error: log },
      () => lines.shift() ?? "",
    );
    if (plan.entry && typeof fn !== "function")
      throw Error("Expected an entry function.");
    const result =
      plan.invoke && typeof fn === "function" ? await fn(...args) : await fn;
    const value = encoder()(result);
    record({ kind: "return", line: 0, scope: plan.entry || "script", value });
    return stringify({ value, argumentsAfter: encoder()(args) });
  } catch (error) {
    return stringify({ error: String(error).slice(0, 900) });
  }
}
