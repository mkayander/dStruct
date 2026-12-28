import { type EntityState } from "@reduxjs/toolkit";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { makeArrayBaseClass } from "#/entities/dataStructures/array/model/arrayBase";
import {
  type TreeNodeData,
  treeNodeDataSelector,
} from "#/entities/dataStructures/node/model/nodeSlice";
import { type CallstackHelper } from "#/features/callstack/model/callstackSlice";

import type { GraphInput } from "../lib/graphInput";

const BaseClass = makeArrayBaseClass(Array);

export class ControlledGraphArray extends BaseClass {
  readonly callstack!: CallstackHelper;
  protected readonly name!: string;
  private readonly itemsMeta!: Map<string | number, TreeNodeData>;

  // Array methods construct their result with a numeric length, not graph metadata.
  static get [Symbol.species]() {
    return Array;
  }

  constructor(
    array: GraphInput,
    name: string,
    graphData: EntityState<TreeNodeData, string>,
    callstack: CallstackHelper,
  ) {
    super();
    for (const edge of array) this.push(edge);

    Object.defineProperties(this, {
      name: {
        value: name,
        enumerable: false,
      },
      argType: { value: ArgumentType.GRAPH, enumerable: false },
      structureType: {
        value: "treeNode",
        enumerable: false,
      },
      itemsMeta: {
        value: new Map(
          treeNodeDataSelector
            .selectAll(graphData)
            .map((item) => [item.value, { ...item }]),
        ),
        enumerable: false,
      },
      callstack: {
        value: callstack,
        enumerable: false,
      },
    });
  }

  public setInfo(vertex: number, info: Record<string, unknown>) {
    const node = this.getNodeMeta(vertex);
    if (!node) return;
    const previous = node.info;
    node.info = { ...info };
    this.callstack.addOne({
      ...this.getDispatchBase(vertex),
      argType: ArgumentType.GRAPH,
      name: "setInfo",
      args: { info: node.info },
      prevArgs: { info: previous },
    });
  }

  protected getNodeMeta(key: number): TreeNodeData | undefined {
    return this.itemsMeta.get(key);
  }

  protected setNodeMeta(key: number | string, data: TreeNodeData): void {
    this.itemsMeta.set(key, data);
  }
}
