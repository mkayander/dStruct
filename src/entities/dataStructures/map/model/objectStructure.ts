import type { EntityState } from "@reduxjs/toolkit";
import { generate } from "short-uuid";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { makeArrayBaseClass } from "#/entities/dataStructures/array/model/arrayBase";
import {
  arrayDataAdapter,
  type ArrayItemData,
} from "#/entities/dataStructures/array/model/arraySlice";
import type { CallstackHelper } from "#/features/callstack/model/callstackSlice";

const ArrayBase = makeArrayBaseClass(Object);

// Keep bookkeeping outside user data so ordinary keys such as "name" and "meta"
// remain enumerable and behave like any other property.
class ObjectTracker extends ArrayBase {
  private readonly items = new Map<string, ArrayItemData>();
  private nextIndex = 0;

  constructor(
    name: string,
    callstack: CallstackHelper,
    nodes?: EntityState<ArrayItemData, string>,
  ) {
    super();
    Object.defineProperties(this, {
      name: { value: name },
      structureType: { value: "array" },
      argType: { value: ArgumentType.OBJECT },
      callstack: { value: callstack },
    });
    if (nodes) {
      for (const id of nodes.ids) {
        const node = nodes.entities[id];
        if (node?.key !== undefined)
          this.items.set(String(node.key), { ...node });
      }
    }
    this.nextIndex = this.items.size;
  }

  track(record: Record<string, unknown>) {
    return new Proxy(record, {
      get: (target, key) => {
        if (typeof key === "string" && !Object.hasOwn(target, key)) {
          switch (key) {
            case "blink":
              return this.blink.bind(this);
            case "setColor":
              return this.setColor.bind(this);
            case "setColorMap":
              return this.setColorMap.bind(this);
            case "clearAppearance":
              return this.clearAppearance.bind(this);
          }
        }
        if (
          typeof key === "string" &&
          globalThis.recordReads !== false &&
          this.items.has(key)
        )
          this.blink(key);
        return Reflect.get(target, key);
      },
      set: (target, key, value) => {
        const success = Reflect.set(target, key, value);
        if (success && typeof key === "string" && Object.hasOwn(target, key)) {
          this.updateItem(value, this.nextIndex++, key);
        }
        return success;
      },
      deleteProperty: (target, key) => {
        const success = Reflect.deleteProperty(target, key);
        if (success && typeof key === "string" && this.items.has(key)) {
          this.callstack.addOne({
            ...this.getDispatchBase(key),
            name: "deleteNode",
          });
          this.items.delete(key);
        }
        return success;
      },
    });
  }

  protected getNodeMeta(key: string) {
    return this.items.get(String(key));
  }
  protected setNodeMeta(key: string, data: ArrayItemData) {
    this.items.set(String(key), data);
  }
}

export const createRuntimeObject = (
  input: string,
  name: string,
  nodes: EntityState<ArrayItemData, string> | undefined,
  callstack: CallstackHelper,
) => {
  const record: unknown = JSON.parse(input);
  if (!record || typeof record !== "object" || Array.isArray(record))
    throw new TypeError("Expected a JSON object");
  return new ObjectTracker(name, callstack, nodes).track({ ...record });
};

export const getRuntimeObject = (callstack: CallstackHelper) =>
  new Proxy(Object, {
    construct(target, args, newTarget) {
      const [input] = args;
      // Object(existingValue) must preserve identity and primitive boxing.
      if (input != null) return Reflect.construct(target, args);
      const tracker = new ObjectTracker(generate(), callstack);
      callstack.addOne({
        ...tracker.getDispatchBase(),
        name: "addArray",
        args: { arrayData: arrayDataAdapter.getInitialState() },
      });
      // User solutions may extend Object (for example a UnionFind class).
      return tracker.track(Reflect.construct(target, [], newTarget));
    },
  });
