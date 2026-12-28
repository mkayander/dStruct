import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArgumentObject } from "#/entities/argument/model/types";
import type { TreeData } from "#/entities/dataStructures/node/model/nodeSlice";
import type { CallstackHelper } from "#/features/callstack/model/callstackSlice";

import { ControlledGraphArray } from "../model/graphArray";
import { parseEdges } from "./graphInput";

export const createRuntimeGraph = (
  nodesData: TreeData | undefined,
  arg: ArgumentObject,
  callstack: CallstackHelper,
) => {
  if (arg.type !== ArgumentType.GRAPH) return null;

  const input = parseEdges(arg.input);
  if (!input) throw new TypeError("Invalid graph edge list");

  return new ControlledGraphArray(
    input,
    arg.name,
    nodesData?.nodes ?? { ids: [], entities: {} },
    callstack,
  );
};
