import { generate } from "short-uuid";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArgumentTreeType } from "#/entities/argument/model/types";
import { getEdgeId } from "#/entities/dataStructures/node/lib/getEdgeId";
import type {
  EdgeData,
  TreeNodeData,
} from "#/entities/dataStructures/node/model/nodeSlice";
import { isNumber } from "#/shared/lib/isNumber";

export type TreeInput = (number | null)[];

export const createNodeData = (
  map: Record<string, TreeNodeData>,
  value: number | undefined | null,
  depth: number,
  argType: ArgumentTreeType,
) => {
  if (!isNumber(value)) return;

  const newId = generate();
  map[newId] = {
    id: newId,
    value: value,
    argType,
    depth,
    x: 0,
    y: 0,
    childrenIds: [],
  };

  return map[newId];
};

export type TreeParsingResult =
  | {
      maxDepth: number;
      nodesMap: Record<string, TreeNodeData>;
      edgesMap: Record<string, EdgeData>;
    }
  | undefined;

export const parseBinaryTreeArgument = (
  rawInput: string,
): TreeParsingResult => {
  const type = ArgumentType.BINARY_TREE;
  let input: unknown;
  try {
    input = JSON.parse(rawInput);
  } catch {
    return;
  }

  if (!Array.isArray(input) || input.length === 0) return;

  const nodesMap: Record<string, TreeNodeData> = {};
  const edgesMap: Record<string, EdgeData> = {};

  const rootNum = input[0];
  if (!isNumber(rootNum)) return;

  const rootData = createNodeData(nodesMap, rootNum, 0, type);
  if (!rootData) return;

  const queue: TreeNodeData[] = [rootData];

  let maxDepth = 0;

  let inputIndex = 1;

  for (
    let index = 0;
    index < queue.length && inputIndex < input.length;
    index++
  ) {
    const current = queue[index];
    if (!current) break;

    const newDepth = current.depth + 1;

    const newLeft = createNodeData(nodesMap, input[inputIndex], newDepth, type);
    if (newLeft) {
      maxDepth = newDepth;
      current.childrenIds[0] = newLeft.id;

      const leftEdge = getEdgeId(current.id, newLeft.id);
      edgesMap[leftEdge] = {
        id: leftEdge,
        sourceId: current.id,
        targetId: newLeft.id,
        isDirected: false,
      };
      queue.push(newLeft);
    }
    inputIndex++;

    const newRight = createNodeData(
      nodesMap,
      input[inputIndex],
      newDepth,
      type,
    );
    if (newRight) {
      maxDepth = newDepth;
      current.childrenIds[1] = newRight.id;

      const rightEdge = getEdgeId(current.id, newRight.id);
      edgesMap[rightEdge] = {
        id: rightEdge,
        sourceId: current.id,
        targetId: newRight.id,
        isDirected: false,
      };
      queue.push(newRight);
    }
    inputIndex++;
  }

  return { maxDepth, nodesMap, edgesMap };
};
