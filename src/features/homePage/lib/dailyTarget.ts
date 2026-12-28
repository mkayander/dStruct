import { practice } from "#/features/studio/practice";

const related = new Map([
  ["maximum-depth-of-binary-tree", "binary-tree-level-order-traversal"],
  ["symmetric-tree", "invert-binary-tree"],
  ["middle-of-the-linked-list", "reverse-linked-list"],
  ["number-of-islands", "shortest-path-in-binary-matrix"],
  ["two-sum-ii-input-array-is-sorted", "two-sum"],
]);
export function dailyTarget(slug: string) {
  const target = practice.find((item) => item.slug === slug);
  if (target) return { kind: "exact", target } as const;
  const alternate = practice.find((item) => item.slug === related.get(slug));
  if (alternate) return { kind: "related", target: alternate } as const;
  return null;
}
