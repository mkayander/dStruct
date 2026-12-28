import { isArgumentTreeType } from "#/entities/argument/lib";
import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { caseSlice } from "#/entities/argument/model/caseSlice";
import type { TreeArgumentData } from "#/entities/argument/model/types";
import { useAppDispatch, useAppStore } from "#/store/hooks";
import { type RootState } from "#/store/makeStore";

function* iterateGraphStructures(state: RootState) {
  for (const treeName in state.treeNode) {
    const treeState = state.treeNode[treeName];
    if (!treeState || treeState.type !== ArgumentType.GRAPH) continue;

    const caseArg = state.testCase.args.entities[treeName];
    if (!caseArg) {
      console.error(`Case argument ${treeName} not found`);
      continue;
    }
    if (!isArgumentTreeType(caseArg)) continue;

    yield { treeName, treeState, caseArg };
  }
}

export const useArgumentsNodeData = () => {
  const store = useAppStore();
  const dispatch = useAppDispatch();
  // Use the same case-level autosave as argument edits so a second graph cannot
  // overwrite the first one's positions with a stale snapshot of the other args.
  const saveGraphNodePositions = () => {
    for (const { treeState, caseArg } of iterateGraphStructures(
      store.getState(),
    )) {
      const nodeData: TreeArgumentData["nodeData"] = {};
      for (const node of Object.values(treeState.nodes.entities)) {
        if (node?.value !== undefined)
          nodeData[node.value] = { x: node.x, y: node.y };
      }
      dispatch(caseSlice.actions.updateNodeData({ ...caseArg, nodeData }));
    }
  };

  const clearGraphNodePositions = () => {
    for (const { treeName } of iterateGraphStructures(store.getState())) {
      dispatch(caseSlice.actions.clearNodeData(treeName));
    }
  };

  return { saveGraphNodePositions, clearGraphNodePositions };
};
