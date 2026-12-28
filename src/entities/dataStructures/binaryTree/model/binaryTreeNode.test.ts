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
