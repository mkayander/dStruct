"use client";

import { useEffect, useMemo, useRef } from "react";
import { generate } from "short-uuid";

import {
  buildCaseArgsContentSignature,
  getArgumentDisplayLabel,
  getMatrixChildArrayArgs,
  isArgumentArrayType,
  isArgumentTreeType,
} from "#/entities/argument/lib";
import { ArgumentType } from "#/entities/argument/model/argumentObject";
import {
  type ArgumentInfo,
  caseSlice,
  selectCaseArguments,
  selectCaseArgumentsInfo,
} from "#/entities/argument/model/caseSlice";
import type {
  ArgumentArrayType,
  ArgumentObject,
  ArgumentTreeType,
} from "#/entities/argument/model/types";
import {
  arrayDataSelector,
  type ArrayItemData,
  arrayStructureSlice,
} from "#/entities/dataStructures/array/model/arraySlice";
import {
  findCentroid,
  positionSnowflakeNodes,
} from "#/entities/dataStructures/graph/lib";
import {
  type GraphInput,
  parseEdges,
} from "#/entities/dataStructures/graph/lib/graphInput";
import {
  type EdgeData,
  getEdgeId,
  treeDataSelector,
  type TreeNodeData,
  treeNodeSlice,
} from "#/entities/dataStructures/node/model/nodeSlice";
import { callstackSlice } from "#/features/callstack/model/callstackSlice";
import { useSolutionParameterNames } from "#/features/codeRunner/hooks/useSolutionParameterNames";
import { isNumber } from "#/shared/lib/isNumber";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";
import { useAppDispatch, useAppSelector } from "#/store/hooks";
import { type AppDispatch } from "#/store/makeStore";

import {
  createNodeData,
  type TreeInput,
  type TreeParsingResult,
} from "../lib/parseBinaryTree";
import { parseBinaryTrees } from "../lib/parseBinaryTrees";

export type { TreeInput, GraphInput };

const parseLinkedListArgument = (rawInput: string): TreeParsingResult => {
  let input: TreeInput | null = null;
  try {
    input = JSON.parse(rawInput);
  } catch (error) {
    console.warn(error);
  }

  if (!Array.isArray(input) || input.length === 0) return;

  const nodesMap: Record<string, TreeNodeData> = {};
  const edgesMap: Record<string, EdgeData> = {};

  let prevNode: TreeNodeData | null = null;
  let maxDepth = 0;

  for (const value of input) {
    if (!isNumber(value)) continue;

    const newNode = createNodeData(
      nodesMap,
      value,
      0,
      ArgumentType.LINKED_LIST,
    );
    if (!newNode) continue;

    if (prevNode) {
      prevNode.childrenIds[0] = newNode.id;

      const edgeId = getEdgeId(prevNode.id, newNode.id);
      edgesMap[edgeId] = {
        id: edgeId,
        sourceId: prevNode.id,
        targetId: newNode.id,
        isDirected: true,
      };
    }

    prevNode = newNode;
    maxDepth++;
  }

  return { maxDepth, nodesMap, edgesMap };
};

const parseGraphArgument = (
  arg: ArgumentObject<ArgumentTreeType>,
): TreeParsingResult => {
  const input = parseEdges(arg.input);
  if (!input?.length) return;

  const savedData = arg.nodeData ?? {};
  const nodesMap: Record<string, TreeNodeData> = {};
  const edgesMap: Record<string, EdgeData> = {};
  const idMap = new Map<number, TreeNodeData>();
  const adjacencyList = new Map<number, number[]>();

  const initNode = (value: number): TreeNodeData => {
    const existing = idMap.get(value);
    if (existing) return existing;

    const newNode = createNodeData(nodesMap, value, 0, ArgumentType.GRAPH);
    if (!newNode) {
      throw new Error("Failed to create node data");
    }

    const { x, y } = savedData[value] ?? { x: 0, y: 0 };
    newNode.x = x;
    newNode.y = y;

    idMap.set(value, newNode);
    adjacencyList.set(value, []);
    return newNode;
  };

  const initEdge = (
    fromId: string,
    toId: string,
    label?: string | number,
  ): EdgeData => {
    const id = JSON.stringify([fromId, toId]);
    if (edgesMap[id]) return edgesMap[id];

    if (label !== undefined) {
      label = String(label);
    }
    const newEdge: EdgeData = {
      id,
      sourceId: fromId,
      targetId: toId,
      label,
      isDirected: true,
    };
    edgesMap[id] = newEdge;
    return newEdge;
  };

  for (const value of input) {
    const [from, to, weight] = value;

    const fromNode = initNode(from);
    const toNode = initNode(to);
    initEdge(fromNode.id, toNode.id, weight);

    fromNode.childrenIds.push(toNode.id);
    adjacencyList.get(from)!.push(to);
    adjacencyList.get(to)!.push(from);
  }

  const centroid = findCentroid(adjacencyList);
  if (centroid === null) return;

  // Anchor each disconnected component separately. (0, 0) is a saved position too.
  const visited = new Set<number>();
  let nextCenter = 300;
  for (const root of [centroid, ...idMap.keys()]) {
    const node = idMap.get(root);
    if (!node || visited.has(root)) continue;
    if (!savedData[root]) {
      node.x = nextCenter;
      node.y = 300;
    }
    positionSnowflakeNodes(
      adjacencyList,
      idMap,
      root,
      node.x,
      node.y,
      visited,
      savedData,
    );
    nextCenter += 420;
  }
  return { maxDepth: 0, nodesMap, edgesMap };
};

const parseTreeArgument = (
  arg: ArgumentObject<ArgumentTreeType>,
  argsInfo: Record<string, ArgumentInfo>,
  dispatch: AppDispatch,
): TreeParsingResult => {
  if (argsInfo[arg.name]?.isParsed) return;

  dispatch(
    treeNodeSlice.actions.clear({
      name: arg.name,
      data: undefined,
    }),
  );

  let parsed: TreeParsingResult;
  switch (arg.type) {
    case ArgumentType.BINARY_TREE:
      return;
    case ArgumentType.LINKED_LIST:
      parsed = parseLinkedListArgument(arg.input);
      break;
    case ArgumentType.GRAPH:
      parsed = parseGraphArgument(arg);
      break;
  }
  installTree(arg, parsed, dispatch);
};

const installTree = (
  arg: ArgumentObject<ArgumentTreeType>,
  parsed: TreeParsingResult,
  dispatch: AppDispatch,
) => {
  if (!parsed) {
    dispatch(
      caseSlice.actions.updateArgumentInfo({
        name: arg.name,
        data: { isParsed: true },
      }),
    );
    return;
  }
  dispatch(
    treeNodeSlice.actions.init({
      name: arg.name,
      type: arg.type,
      order: arg.order,
    }),
  );
  dispatch(
    treeNodeSlice.actions.addMany({
      name: arg.name,
      data: {
        maxDepth: parsed.maxDepth,
        nodes: Object.values(parsed.nodesMap),
      },
    }),
  );
  if (parsed.edgesMap) {
    dispatch(
      treeNodeSlice.actions.addManyEdges({
        name: arg.name,
        data: Object.values(parsed.edgesMap),
      }),
    );
  }
  dispatch(
    caseSlice.actions.updateArgumentInfo({
      name: arg.name,
      data: { isParsed: true },
    }),
  );
};

type ArrayArg = ArgumentObject<ArgumentArrayType>;

const parseArrayArgument = (
  arg: ArrayArg,
  argsInfo: Record<string, ArgumentInfo>,
  dispatch: AppDispatch,
  parameterNames?: readonly (string | undefined)[],
): ArrayArg[] | undefined => {
  if (argsInfo[arg.name]?.isParsed) return;

  dispatch(
    arrayStructureSlice.actions.clear({
      name: arg.name,
      data: undefined,
    }),
  );

  let array: Array<number | string> | null = null;

  let childArgs: ArrayArg[] | undefined;
  if (arg.type === ArgumentType.MATRIX) {
    try {
      childArgs = getMatrixChildArrayArgs(arg, (childArg) =>
        parseArrayArgument(childArg, argsInfo, dispatch, parameterNames),
      );
      array = new Array(childArgs.length);
    } catch (error) {
      console.warn(error);
    }
  }
  const childNames = childArgs?.map((arg) => arg.name);
  if (arg.type === ArgumentType.ARRAY) {
    try {
      array = JSON.parse(arg.input);
    } catch (error) {
      console.warn(error);
    }
  } else if (arg.type === ArgumentType.STRING) {
    array = arg.input.split("");
  }

  let newItems: ArrayItemData[] | null = null;
  if (arg.type === ArgumentType.OBJECT) {
    try {
      const record: unknown = JSON.parse(arg.input);
      if (record && typeof record === "object" && !Array.isArray(record)) {
        newItems = Object.entries(record).map(([key, value], index) => ({
          id: generate(),
          index,
          key,
          value: safeStringify(value),
        }));
      }
    } catch {
      // The input can contain an incomplete object while the user is typing.
    }
  }
  if (array) {
    newItems = [];
    for (let i = 0; i < array.length; i++) {
      let value: string | undefined = safeStringify(array[i]);
      const childName = childNames?.[i];
      if (childName) {
        value = undefined;
      }
      const newId = generate();
      newItems[i] = {
        id: newId,
        index: i,
        value,
        childName,
      };
    }
  }

  dispatch(
    arrayStructureSlice.actions.init({
      name: arg.name,
      parentName: arg.parentName,
      childNames: childArgs?.map((arg) => arg.name),
      order: arg.order,
      argType: arg.type,
      displayLabel: getArgumentDisplayLabel(arg, parameterNames),
    }),
  );
  if (newItems) {
    dispatch(
      arrayStructureSlice.actions.addMany({
        name: arg.name,
        data: newItems,
      }),
    );
  }

  dispatch(
    caseSlice.actions.updateArgumentInfo({
      name: arg.name,
      data: { isParsed: true },
    }),
  );

  return childArgs;
};

export const useArgumentsParsing = () => {
  const dispatch = useAppDispatch();

  const args = useAppSelector(selectCaseArguments);
  const argsInfo = useAppSelector(selectCaseArgumentsInfo);
  const arrayData = useAppSelector(arrayDataSelector);
  const parameterNames = useSolutionParameterNames();
  const projectId = useAppSelector((state) => state.testCase.projectId);
  const caseId = useAppSelector((state) => state.testCase.caseId);
  const treeData = useAppSelector(treeDataSelector);
  const argsContentSignature = useMemo(
    () => buildCaseArgsContentSignature(projectId, caseId, args),
    [args, caseId, projectId],
  );
  const prevArgsSignatureRef = useRef<string | null>(null);

  // Keep structure captions in sync when the user renames solution parameters in code.
  useEffect(() => {
    for (const arg of args) {
      if (!isArgumentArrayType(arg) || arg.parentName) continue;

      const nextLabel = getArgumentDisplayLabel(arg, parameterNames);
      const currentLabel = arrayData[arg.name]?.displayLabel;
      if (currentLabel === nextLabel) continue;

      dispatch(
        arrayStructureSlice.actions.setDisplayLabel({
          name: arg.name,
          data: { displayLabel: nextLabel },
        }),
      );
    }
  }, [args, arrayData, dispatch, parameterNames]);

  // Each batch belongs to one case revision. Cancel outstanding work on edit or navigation.
  useEffect(() => {
    const pending = args.filter(
      (arg): arg is ArgumentObject<ArgumentType.BINARY_TREE> =>
        arg.type === ArgumentType.BINARY_TREE && !argsInfo[arg.name]?.isParsed,
    );
    if (!pending.length) return;
    for (const arg of pending) {
      dispatch(
        treeNodeSlice.actions.clear({ name: arg.name, data: undefined }),
      );
    }
    // Coalesce same-turn edits and Strict Mode remounts before starting a worker.
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      const cancel = parseBinaryTrees(
        pending.map((arg) => arg.input),
        (results) => {
          pending.forEach((arg, index) =>
            installTree(arg, results[index], dispatch),
          );
        },
      );
      controller.signal.addEventListener("abort", cancel, { once: true });
    });
    return () => controller.abort();
  }, [args, argsInfo, dispatch, projectId, caseId]);

  // Keep the remaining structures in sync and reset playback on actual argument edits.
  useEffect(() => {
    const removedTreeNames = new Set(Object.keys(treeData));
    const removedArrayNames = new Set(Object.keys(arrayData));
    for (const arg of args) {
      if (isArgumentTreeType(arg)) {
        if (arg.type !== ArgumentType.BINARY_TREE)
          parseTreeArgument(arg, argsInfo, dispatch);
        removedTreeNames.delete(arg.name);
      } else if (isArgumentArrayType(arg)) {
        const childNames =
          parseArrayArgument(arg, argsInfo, dispatch, parameterNames) ??
          arrayData[arg.name]?.childNames;

        childNames?.forEach((value) => {
          const name = typeof value === "string" ? value : value.name;
          removedArrayNames.delete(name);
        });

        removedArrayNames.delete(arg.name);
      }
    }

    if (removedTreeNames.size > 0) {
      dispatch(treeNodeSlice.actions.clearMany([...removedTreeNames]));
    }
    if (removedArrayNames.size > 0) {
      dispatch(arrayStructureSlice.actions.clearMany([...removedArrayNames]));
    }

    // Only clear callstack when case args *meaningfully* change (case switch / arg edits),
    // not when `setAll` rehydrates the same args with new entity references or when
    // `argsInfo` updates from parsing.
    if (
      prevArgsSignatureRef.current !== null &&
      prevArgsSignatureRef.current !== argsContentSignature
    ) {
      dispatch(callstackSlice.actions.removeAll());
    }
    prevArgsSignatureRef.current = argsContentSignature;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [args, argsInfo, argsContentSignature, dispatch, parameterNames]);
};
