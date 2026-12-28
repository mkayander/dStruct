import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArgumentObject } from "#/entities/argument/model/types";
import { serializeBinaryTreeLevelOrderWithIds } from "#/entities/dataStructures/node/lib/serializeTreeForPython";
import type { TreeDataState } from "#/entities/dataStructures/node/model/nodeSlice";

const reviewedInversions = new Map([
  ["[1,2,3,4,5,6,7]", "[1,3,2,7,6,5,4]"],
  ["[4,2,7,1,3,6,9]", "[4,7,2,9,6,3,1]"],
  ["[8,4,10,1,6,9,13]", "[8,10,4,13,9,6,1]"],
  ["[2,1,3]", "[2,3,1]"],
  ["[1,2,null,3]", "[1,null,2,null,3]"],
]);

export const expectedInversion = (input: unknown) =>
  reviewedInversions.get(JSON.stringify(input));

export function reviewedExpectation(
  slug: string,
  args: ArgumentObject[],
  trees: TreeDataState,
) {
  const [arg] = args;
  if (
    slug !== "invert-binary-tree" ||
    args.length !== 1 ||
    arg?.type !== ArgumentType.BINARY_TREE
  )
    return;
  const tree = serializeBinaryTreeLevelOrderWithIds(trees[arg.name], arg.name);
  return (tree && expectedInversion(tree.levelOrder)) || undefined;
}

export function matchesExpectedTree(output: string, expected: string) {
  try {
    return (
      JSON.stringify(JSON.parse(output.replace(/^Binary Tree /, ""))) ===
      expected
    );
  } catch {
    return false;
  }
}
