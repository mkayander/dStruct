import { CallstackHelper } from "#/features/callstack/model/callstackSlice";

import { getRuntimeBinaryTreeClass } from "./binaryTreeNode";

it("prints mirrored children with duplicate values and distinguishes real back references", () => {
  const Tree = getRuntimeBinaryTreeClass(new CallstackHelper());
  const root = new Tree(1, new Tree(2, new Tree(4)), new Tree(2));
  expect(String(root)).toBe("Binary Tree [1,2,2,4]");
  [root.left, root.right] = [root.right, root.left];
  expect(String(root)).toBe("Binary Tree [1,2,2,null,null,4]");
  root.left = root;
  expect(String(root)).toBe("Binary Tree [1,Ref to #0,2,4]");
  root.left = root.right;
  expect(String(root)).toBe("Binary Tree [1,2,Ref to #1,4]");
});

it("serializes sparse and right-cyclic links without appending phantom reads or mutating the next playback", () => {
  const history = new CallstackHelper();
  const Tree = getRuntimeBinaryTreeClass(history);
  const leaf = new Tree(4);
  const child = new Tree(4, null, leaf);
  const root = new Tree(1, null, child);
  const previous = globalThis.recordReads;
  try {
    for (const enabled of [true, false]) {
      globalThis.recordReads = enabled;
      const frames = history.frames.slice();
      expect(String(root)).toBe("Binary Tree [1,null,4,null,4]");
      expect(String(root)).toBe("Binary Tree [1,null,4,null,4]");
      expect(history.frames).toEqual(frames);
      expect(globalThis.recordReads).toBe(enabled);
    }
    leaf.right = root;
    expect(String(root)).toBe("Binary Tree [1,null,4,null,4,null,Ref to #0]");
    leaf.right = null;
    expect(String(root)).toBe("Binary Tree [1,null,4,null,4]");
    expect(String(leaf)).toBe("Binary Tree [4]");
  } finally {
    globalThis.recordReads = previous;
  }
});
