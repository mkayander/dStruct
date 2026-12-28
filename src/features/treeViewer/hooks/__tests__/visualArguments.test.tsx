import { configureStore } from "@reduxjs/toolkit";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { caseSlice } from "#/entities/argument/model/caseSlice";
import type { ArgumentObject } from "#/entities/argument/model/types";
import { createRuntimeGraph } from "#/entities/dataStructures/graph/lib/createRuntimeGraph";
import {
  createRuntimeObject,
  getRuntimeObject,
} from "#/entities/dataStructures/map/model/objectStructure";
import { MapStructureView } from "#/entities/dataStructures/map/ui/MapStructureView";
import { treeNodeSlice } from "#/entities/dataStructures/node/model/nodeSlice";
import { CallstackHelper } from "#/features/callstack/model/callstackSlice";
import { rootReducer } from "#/store/rootReducer";

import { useArgumentsNodeData } from "../useArgumentsNodeData";
import { useArgumentsParsing } from "../useArgumentsParsing";

vi.mock("#/features/codeRunner/hooks/useSolutionParameterNames", () => ({
  useSolutionParameterNames: () => undefined,
}));

const mount = (data: ArgumentObject[]) => {
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(
    caseSlice.actions.setArguments({
      projectId: "project",
      caseId: "case",
      data,
    }),
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const { result } = renderHook(
    () => {
      useArgumentsParsing();
      return useArgumentsNodeData();
    },
    { wrapper },
  );
  return { store, result, wrapper };
};

describe("argument visualization", () => {
  it("installs the current worker result and resolves empty trees", async () => {
    const tree = {
      name: "tree",
      type: ArgumentType.BINARY_TREE,
      order: 0,
      input: "[1,2,3]",
    };
    const { store } = mount([tree]);
    act(() => {
      store.dispatch(
        caseSlice.actions.updateArgument({ ...tree, input: "[20,null,21]" }),
      );
    });
    await waitFor(() =>
      expect(store.getState().testCase.info.tree?.isParsed).toBe(true),
    );
    expect(
      Object.values(store.getState().treeNode.tree?.nodes.entities ?? {}).map(
        (node) => node.value,
      ),
    ).toEqual([20, 21]);
    act(() => {
      store.dispatch(
        caseSlice.actions.updateArgument({ ...tree, input: "[]" }),
      );
    });
    await waitFor(() =>
      expect(store.getState().testCase.info.tree?.isParsed).toBe(true),
    );
    expect(store.getState().treeNode.tree).toBeUndefined();
  });

  it("handles vertex zero, disconnected components and saves both graphs after dragging at 2x zoom", () => {
    const graph = {
      name: "edges",
      type: ArgumentType.GRAPH,
      order: 0,
      input: "[[0,1],[0,2],[4,5,0]]",
      nodeData: { "0": { x: 0, y: 0 } },
    } as const;
    const { store, result } = mount([
      graph,
      { ...graph, name: "other", order: 1 },
    ]);
    const tree = store.getState().treeNode.edges;
    if (!tree) throw new Error("Missing graph");
    const nodes = Object.values(tree.nodes.entities);
    const root = nodes[0];
    if (!root) throw new Error("Missing graph root");
    expect(nodes).toHaveLength(5);
    expect(nodes[0]).toMatchObject({ value: 0, x: 0, y: 0 });
    expect(
      new Set(nodes.map((node) => JSON.stringify([node.x, node.y]))).size,
    ).toBe(5);
    expect(
      Object.values(tree.edges.entities).map((edge) => edge.label),
    ).toContain("0");
    act(() => {
      store.dispatch(
        treeNodeSlice.actions.dragNode({
          treeName: "edges",
          nodeId: root.id,
          startX: 0,
          startY: 0,
          startClientX: 10,
          startClientY: 20,
          clientX: 40,
          clientY: 100,
          scale: 2,
        }),
      );
      result.current.saveGraphNodePositions();
    });
    const { args, isEdited } = store.getState().testCase;
    expect(isEdited).toBe(true);
    expect(args.entities.edges).toMatchObject({
      nodeData: { "0": { x: 15, y: 40 } },
    });
    expect(args.entities.other).toMatchObject({
      nodeData: { "0": { x: 0, y: 0 }, "4": expect.anything() },
    });
    const callstack = new CallstackHelper();
    const runtime = createRuntimeGraph(tree, graph, callstack);
    expect(runtime?.slice(0, 1)).toEqual([[0, 1]]);
    expect(
      createRuntimeGraph(undefined, { ...graph, input: "[]" }, callstack)
        ?.length,
    ).toBe(0);
    runtime?.setInfo(0, { cost: 3 });
    runtime?.setInfo(0, { cost: 8 });
    expect(callstack.frames[1]).toMatchObject({
      name: "setInfo",
      nodeId: root.id,
      args: { info: { cost: 8 } },
      prevArgs: { info: { cost: 3 } },
    });
  });

  it("displays object fields distinctly from maps and tracks existing, new and removed keys", () => {
    const input = '{"name":"Ada","meta":0}';
    const { store, wrapper } = mount([
      { name: "record", type: ArgumentType.OBJECT, order: 0, input },
    ]);
    const data = store.getState().arrayStructure.record;
    if (!data) throw new Error("Missing object");
    render(<MapStructureView data={data} />, { wrapper });
    expect(screen.getByText('"name"')).toBeVisible();
    expect(screen.getByText("Ada")).toBeVisible();
    expect(screen.getByText("{")).toBeVisible();
    expect(screen.queryByText("⇒")).not.toBeInTheDocument();
    const callstack = new CallstackHelper();
    const record = createRuntimeObject(input, "record", data.nodes, callstack);
    expect(Object.keys(record)).toEqual(["name", "meta"]);
    record.name = "Mae";
    record.active = true;
    delete record.meta;
    expect(callstack.frames).toMatchObject([
      { name: "setVal", nodeId: data.nodes.ids[0], args: { value: "Mae" } },
      { name: "addArrayItem", args: { key: "active", value: "true" } },
      { name: "deleteNode", nodeId: data.nodes.ids[1] },
    ]);
    expect(JSON.stringify(record)).toBe('{"name":"Mae","active":true}');
  });

  it("keeps the prototype of solutions that extend the runtime Object", () => {
    const callstack = new CallstackHelper();
    const RuntimeObject = getRuntimeObject(callstack);
    class UnionFind extends RuntimeObject {
      constructor() {
        super();
        this.parents = [0, 1];
      }
      declare parents: number[];
      find(vertex: number) {
        return this.parents[vertex];
      }
    }
    const graph = new UnionFind();
    expect(graph.find(1)).toBe(1);
    expect(graph).toBeInstanceOf(UnionFind);
    expect(callstack.frames[0]).toMatchObject({
      name: "addArray",
      argType: ArgumentType.OBJECT,
    });
  });
});
