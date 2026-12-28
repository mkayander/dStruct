import { Queue } from "@datastructures-js/queue";
import { generate } from "short-uuid";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import {
  NodeBase,
  type NodeMeta,
} from "#/entities/dataStructures/node/model/nodeBase";
import type { TreeNodeData } from "#/entities/dataStructures/node/model/nodeSlice";
import type { CallstackHelper } from "#/features/callstack/model/callstackSlice";

export interface BinaryNodeMeta<
  T extends number | string = number | string,
> extends NodeMeta {
  depth: number;
  isRoot?: boolean;
  isLeaf?: boolean;
  maxDepth?: number;
  rootNode?: BinaryTreeNode<T>;
}

export class BinaryTreeNode<
  T extends number | string = number | string,
> extends NodeBase<T> {
  constructor(
    value: T,
    left: BinaryTreeNode<T> | null = null,
    right: BinaryTreeNode<T> | null = null,
    meta: BinaryNodeMeta<T>,
    name: string,
    callstack: CallstackHelper,
    addToCallstack?: boolean,
  ) {
    super(value, meta, name, callstack);
    Object.defineProperties(this, {
      _left: {
        value: left,
        enumerable: false,
        writable: true,
      },
      _right: {
        value: right,
        enumerable: false,
        writable: true,
      },
    });

    if (addToCallstack) {
      this.callstack.addOne({
        ...this.getDispatchBase(),
        name: "addNode",
        args: { value },
      });
    }
  }

  /** Keep callstack/Redux `treeName` aligned with the parent so the whole tree lives in one bucket. */
  private adoptVisualizationTreeName(child: BinaryTreeNode<T> | null): void {
    if (child) {
      child.name = this.name;
    }
  }

  private _left!: BinaryTreeNode<T> | null;

  public get left() {
    return this._left;
  }

  public set left(node: BinaryTreeNode<T> | null) {
    const prevNode = this._left;
    this._left = node;
    this.callstack.addOne({
      ...this.getDispatchBase(),
      name: "setLeftChild",
      args: { childId: node?.meta.id ?? null, childTreeName: node?.name },
      prevArgs: {
        childId: prevNode?.meta.id ?? null,
        childTreeName: prevNode?.name,
      },
    });
    this.adoptVisualizationTreeName(node);
  }

  private _right!: BinaryTreeNode<T> | null;

  public get right() {
    return this._right;
  }

  public set right(node: BinaryTreeNode<T> | null) {
    const prevNode = this._right;
    this._right = node;
    this.callstack.addOne({
      ...this.getDispatchBase(),
      name: "setRightChild",
      args: { childId: node?.meta.id ?? null, childTreeName: node?.name },
      prevArgs: {
        childId: prevNode?.meta.id ?? null,
        childTreeName: prevNode?.name,
      },
    });
    this.adoptVisualizationTreeName(node);
  }

  static fromNodeData(
    name: string,
    nodeData: TreeNodeData | undefined,
    dataMap: Record<string, TreeNodeData>,
    callstack: CallstackHelper,
    meta?: Partial<BinaryNodeMeta>,
  ): BinaryTreeNode | null {
    if (!nodeData) return null;

    const {
      id,
      value,
      childrenIds: [left, right],
    } = nodeData;

    const newMeta = {
      ...meta,
      depth: (meta?.depth ?? -1) + 1,
    };

    const leftNode = left
      ? BinaryTreeNode.fromNodeData(
          name,
          dataMap[left],
          dataMap,
          callstack,
          newMeta,
        )
      : null;
    const rightNode = right
      ? BinaryTreeNode.fromNodeData(
          name,
          dataMap[right],
          dataMap,
          callstack,
          newMeta,
        )
      : null;

    if (!leftNode && !rightNode) {
      newMeta.isLeaf = true;
    }

    return new BinaryTreeNode(
      value ?? "",
      leftNode,
      rightNode,
      { ...newMeta, id, type: ArgumentType.BINARY_TREE },
      name,
      callstack,
    );
  }

  public toString(): string {
    const result: (T | null | string)[] = [];
    const queue = new Queue<BinaryTreeNode<T> | null>();
    const seen = new Map<BinaryTreeNode<T>, number>();
    queue.enqueue(this);
    const recordReads = globalThis.recordReads;
    globalThis.recordReads = false;
    try {
      while (!queue.isEmpty()) {
        const node = queue.dequeue();
        if (!node) {
          result.push(null);
          continue;
        }
        const previous = seen.get(node);
        if (previous !== undefined) {
          result.push(`Ref to #${previous}`);
          continue;
        }
        seen.set(node, result.length);
        result.push(node.val);
        queue.enqueue(node.left);
        queue.enqueue(node.right);
      }
      while (result.at(-1) === null) result.pop();
      return `Binary Tree [${result.map((value) => value ?? "null").join(",")}]`;
    } finally {
      globalThis.recordReads = recordReads;
    }
  }
}

export const getRuntimeBinaryTreeClass = (callstack: CallstackHelper) =>
  class BinaryTree extends BinaryTreeNode {
    constructor(
      val: number,
      left: BinaryTreeNode | null = null,
      right: BinaryTreeNode | null = null,
    ) {
      const treeName = generate();
      // Wire children via setters so the callstack (and Redux) link them under this tree; passing
      // them into `super` would skip setters and leave each subtree in its own `treeName` bucket.
      super(
        val,
        null,
        null,
        {
          id: generate(),
          type: ArgumentType.BINARY_TREE,
          depth: 0,
        },
        treeName,
        callstack,
        true,
      );
      if (left) {
        this.left = left;
      }
      if (right) {
        this.right = right;
      }
    }
  };
