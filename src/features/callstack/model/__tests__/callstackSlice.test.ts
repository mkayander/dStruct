import { describe, expect, it } from "vitest";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { makeStore } from "#/store/makeStore";

import { callstackSlice, selectPlaybackSourceLine } from "../callstackSlice";

describe("callstackSlice", () => {
  it("increments resetVersion when a reset is marked", () => {
    const state = callstackSlice.reducer(
      undefined,
      callstackSlice.actions.markReset(),
    );

    expect(state.resetVersion).toBe(1);
  });

  it("selectPlaybackSourceLine walks back to the nearest frame with source", () => {
    const store = makeStore();
    store.dispatch(
      callstackSlice.actions.setStatus({
        isReady: true,
        error: null,
        result: "",
        runtime: 1,
        startTimestamp: 0,
        frames: [
          {
            id: "a",
            timestamp: 0,
            treeName: "main",
            structureType: "treeNode",
            argType: ArgumentType.BINARY_TREE,
            nodeId: "n1",
            name: "blink",
            source: { line: 5 },
          },
          {
            id: "b",
            timestamp: 1,
            treeName: "main",
            structureType: "treeNode",
            argType: ArgumentType.BINARY_TREE,
            nodeId: "n1",
            name: "setColor",
            args: { color: "red" },
          },
        ],
        lastRunCodeSource: "same",
        codeModifiedSinceRun: false,
      }),
    );
    store.dispatch(callstackSlice.actions.setFrameIndex(1));
    expect(selectPlaybackSourceLine(store.getState())).toBe(5);
  });

  it("selectPlaybackSourceLine is null when codeModifiedSinceRun", () => {
    const store = makeStore();
    store.dispatch(
      callstackSlice.actions.setStatus({
        isReady: true,
        error: null,
        result: "",
        runtime: 1,
        startTimestamp: 0,
        frames: [
          {
            id: "a",
            timestamp: 0,
            treeName: "main",
            structureType: "treeNode",
            argType: ArgumentType.BINARY_TREE,
            nodeId: "n1",
            name: "blink",
            source: { line: 2 },
          },
        ],
        lastRunCodeSource: "x",
        codeModifiedSinceRun: false,
      }),
    );
    store.dispatch(callstackSlice.actions.setFrameIndex(0));
    store.dispatch(callstackSlice.actions.markCodeSnapshotStale());
    expect(selectPlaybackSourceLine(store.getState())).toBeNull();
  });

  it("selectPlaybackSourceLine clamps frameIndex when it exceeds frames length", () => {
    const store = makeStore();
    store.dispatch(
      callstackSlice.actions.setStatus({
        isReady: true,
        error: null,
        result: "",
        runtime: 1,
        startTimestamp: 0,
        frames: [
          {
            id: "a",
            timestamp: 0,
            treeName: "main",
            structureType: "treeNode",
            argType: ArgumentType.BINARY_TREE,
            nodeId: "n1",
            name: "blink",
            source: { line: 10 },
          },
        ],
        lastRunCodeSource: "x",
        codeModifiedSinceRun: false,
      }),
    );
    store.dispatch(callstackSlice.actions.setFrameIndex(99));
    expect(selectPlaybackSourceLine(store.getState())).toBe(10);
  });

  it("selectPlaybackSourceLine is null when frameIndex is -1", () => {
    const store = makeStore();
    store.dispatch(
      callstackSlice.actions.setStatus({
        isReady: true,
        error: null,
        result: "",
        runtime: 1,
        startTimestamp: 0,
        frames: [
          {
            id: "a",
            timestamp: 0,
            treeName: "main",
            structureType: "treeNode",
            argType: ArgumentType.BINARY_TREE,
            nodeId: "n1",
            name: "blink",
            source: { line: 2 },
          },
        ],
        lastRunCodeSource: "x",
        codeModifiedSinceRun: false,
      }),
    );
    expect(selectPlaybackSourceLine(store.getState())).toBeNull();
  });

  it("removeAll clears lastRunCodeSource and sets codeModifiedSinceRun", () => {
    let state = callstackSlice.reducer(
      undefined,
      callstackSlice.actions.setStatus({
        isReady: true,
        error: null,
        result: "",
        runtime: 1,
        startTimestamp: 0,
        frames: [],
        lastRunCodeSource: "snapshot",
        codeModifiedSinceRun: false,
      }),
    );
    state = callstackSlice.reducer(
      state,
      callstackSlice.actions.setFrameIndex(26),
    );
    state = callstackSlice.reducer(
      state,
      callstackSlice.actions.setIsPlaying(true),
    );
    state = callstackSlice.reducer(state, callstackSlice.actions.removeAll());
    expect(state.frameIndex).toBe(-1);
    expect(state.isPlaying).toBe(false);
    expect(state.resetVersion).toBe(1);
    expect(state.lastRunCodeSource).toBeNull();
    expect(state.codeModifiedSinceRun).toBe(true);
  });

  it("setStatus stores lastRunCodeSource and codeModifiedSinceRun", () => {
    const state = callstackSlice.reducer(
      undefined,
      callstackSlice.actions.setStatus({
        isReady: true,
        error: null,
        result: "ok",
        runtime: 10,
        startTimestamp: 100,
        frames: [],
        lastRunCodeSource: "const x = 1",
        codeModifiedSinceRun: false,
      }),
    );
    expect(state.lastRunCodeSource).toBe("const x = 1");
    expect(state.codeModifiedSinceRun).toBe(false);
  });
});
