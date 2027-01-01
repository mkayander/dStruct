import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArgumentObject } from "#/entities/argument/model/types";
import {
  serializeBinaryTreeLevelOrderWithIds,
  serializeLinkedListWithIds,
} from "#/entities/dataStructures/node/lib/serializeTreeForPython";
import type { TreeDataState } from "#/entities/dataStructures/node/model/nodeSlice";
import { graphExamples, graphInputs } from "#/features/studio/graphExamples";
import { lessonSlug } from "#/features/studio/lesson";
import { scenes } from "#/features/studio/manifest";
import { practice, practiceSlug } from "#/features/studio/practice";
import { fixture } from "#/features/studio/recording";

const reviewedInversions = new Map([
  ["[1,2,3,4,null,6,7]", "[1,3,2,7,6,null,4]"],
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
  if (slug === "studio-prefix-v1") {
    const [roots, sentence] = args;
    if (
      args.length !== 2 ||
      roots?.type !== ArgumentType.ARRAY ||
      sentence?.type !== ArgumentType.STRING ||
      sentence.input !== "runner in snowfall raincoat"
    )
      return;
    try {
      if (
        JSON.stringify(JSON.parse(roots.input)) ===
        JSON.stringify(["rain", "run", "snow", "runner"])
      )
        return JSON.stringify("run in snow rain");
    } catch {
      return;
    }
    return;
  }
  const graph = graphExamples.find((item) => item.slug === slug);
  if (graph) {
    const { roads, parent, expected } = graphInputs(graph);
    try {
      if (
        args.length === 2 &&
        args.every(
          (arg, index) =>
            arg.type === ArgumentType.ARRAY &&
            JSON.stringify(JSON.parse(arg.input)) ===
              JSON.stringify(index === 0 ? roads : parent),
        )
      )
        return JSON.stringify(expected);
    } catch {
      return;
    }
    return;
  }
  const review = practice.find((item) => practiceSlug(item.slug) === slug);
  if (review) {
    const types = Object.values(review.types);
    if (
      args.length !== types.length ||
      args.some((arg, index) => arg.type !== types[index])
    )
      return;
    try {
      const current = args.map((arg) => {
        if (arg.type === ArgumentType.BINARY_TREE)
          return serializeBinaryTreeLevelOrderWithIds(trees[arg.name], arg.name)
            ?.levelOrder;
        if (arg.type === ArgumentType.LINKED_LIST)
          return serializeLinkedListWithIds(trees[arg.name], arg.name)?.values;
        return JSON.parse(arg.input);
      });
      const matched = review.cases.find(
        ([inputs]) => JSON.stringify(inputs) === JSON.stringify(current),
      );
      return matched ? JSON.stringify(matched[1]) : undefined;
    } catch {
      return;
    }
  }
  const [arg] = args;
  const scene = scenes.find((item) => item.slug === slug);
  if (scene && args.length === 1 && arg) {
    const type = [
      ArgumentType.ARRAY,
      ArgumentType.BINARY_TREE,
      ArgumentType.MATRIX,
    ][scene.mode];
    if (arg.type !== type) return;
    const { input, expected } = fixture(scene);
    try {
      const current =
        arg.type === ArgumentType.BINARY_TREE
          ? serializeBinaryTreeLevelOrderWithIds(trees[arg.name], arg.name)
              ?.levelOrder
          : JSON.parse(arg.input);
      if (JSON.stringify(current) === JSON.stringify(input))
        return JSON.stringify(expected);
    } catch {
      return;
    }
    return;
  }
  if (
    (slug !== "invert-binary-tree" && slug !== lessonSlug) ||
    args.length !== 1 ||
    arg?.type !== ArgumentType.BINARY_TREE
  )
    return;
  const tree = serializeBinaryTreeLevelOrderWithIds(trees[arg.name], arg.name);
  return (tree && expectedInversion(tree.levelOrder)) || undefined;
}

type Comparison = {
  matches: boolean;
  difference?: { index: number; expected?: string; actual?: string };
};

export function compareResult(
  output: string,
  expected: string,
  slug?: string,
): Comparison {
  try {
    if (
      slug === "studio-prefix-v1" ||
      graphExamples.some((item) => item.slug === slug)
    ) {
      const route = JSON.parse(expected);
      return { matches: output === route || output === "'" + route + "'" };
    }
    let normalized = output.trim().replace(/^Binary Tree /, "");
    if (
      slug === practiceSlug("reverse-linked-list") ||
      slug === practiceSlug("reverse-linked-list-ii")
    ) {
      if (normalized.startsWith("[") && normalized.endsWith("]"))
        normalized = normalized.slice(1, -1);
      if (!/^-?\d+(?: -> -?\d+)*$/.test(normalized)) return { matches: false };
      normalized = "[" + normalized.split(" -> ").join(",") + "]";
    }
    const value = JSON.parse(
      normalized === "True"
        ? "true"
        : normalized === "False"
          ? "false"
          : normalized,
    );

    if (JSON.stringify(value) === expected) return { matches: true };
    // Index order has no meaning in Two Sum. A positional mismatch would
    // incorrectly suggest that a correct index belongs in a fixed slot.
    if (slug === practiceSlug("two-sum"))
      return {
        matches:
          Array.isArray(value) &&
          value.length === 2 &&
          JSON.stringify([value[1], value[0]]) === expected,
      };
    const target: unknown = JSON.parse(expected);
    if (Array.isArray(value) && Array.isArray(target)) {
      for (
        let index = 0;
        index < Math.max(target.length, value.length);
        index++
      ) {
        const wanted = JSON.stringify(target[index]);
        const actual = JSON.stringify(value[index]);
        if (wanted !== actual)
          return {
            matches: false,
            difference: { index, expected: wanted, actual },
          };
      }
    }
    return { matches: false };
  } catch {
    return { matches: false };
  }
}

export function matchesExpectedSequence(
  output: string,
  expected: string,
  slug?: string,
) {
  return compareResult(output, expected, slug).matches;
}
