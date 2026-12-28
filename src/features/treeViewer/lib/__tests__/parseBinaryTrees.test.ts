import { afterEach, describe, expect, it, vi } from "vitest";

import type { TreeParsingResult } from "../parseBinaryTree";
import { parseBinaryTrees } from "../parseBinaryTrees";

afterEach(() => vi.unstubAllGlobals());

describe("binary tree parsing", () => {
  it("parses sparse trees and empty or malformed inputs in one worker batch", async () => {
    const [tree, empty, malformed] = await new Promise<TreeParsingResult[]>(
      (resolve) =>
        parseBinaryTrees(["[0,null,1,2,null]", "[]", "invalid"], resolve),
    );
    expect([empty, malformed]).toEqual([undefined, undefined]);
    expect(tree?.maxDepth).toBe(2);
    const nodes = Object.values(tree?.nodesMap ?? {});
    expect(nodes.map((node) => node.value)).toEqual([0, 1, 2]);
    if (!nodes[0] || !nodes[1] || !nodes[2]) throw new Error("Missing nodes");
    expect(nodes[0].childrenIds[0]).toBeUndefined();
    expect(nodes[0].childrenIds[1]).toBe(nodes[1].id);
    expect(nodes[1].childrenIds[0]).toBe(nodes[2].id);
    expect(Object.keys(tree?.edgesMap ?? {})).toHaveLength(2);
  });

  it("terminates a cancelled worker and ignores late replies", () => {
    const terminate = vi.fn();
    const postMessage = vi.fn();
    let reply: () => void = () => {};
    vi.stubGlobal(
      "Worker",
      class {
        terminate = terminate;
        postMessage = postMessage;
        onmessage?: (message: { data: TreeParsingResult[] }) => void;
        constructor() {
          reply = () => this.onmessage?.({ data: [undefined] });
        }
      },
    );
    const onComplete = vi.fn();
    const cancel = parseBinaryTrees(["[123]"], onComplete);
    expect(postMessage).toHaveBeenCalledWith(["[123]"]);
    cancel();
    reply();
    expect(terminate).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("falls back to the same parser when workers are unavailable", () => {
    vi.stubGlobal("Worker", undefined);
    const complete = vi.fn();
    parseBinaryTrees(["[1,2,3]"], complete);
    expect(complete).toHaveBeenCalledWith([
      expect.objectContaining({ maxDepth: 1 }),
    ]);
  });
});
