import type { Locales } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";

type Review = {
  slug: string;
  title: string;
  types: Record<
    string,
    "array" | "number" | "matrix" | "binaryTree" | "linkedList" | "graph"
  >;
  cases: [unknown[], unknown][];
};
export const practice: Review[] = [
  {
    slug: "invert-binary-tree",
    title: "Invert Binary Tree",
    types: { root: "binaryTree" },
    cases: [
      [[[1, 2, 3, 4, 5, 6, 7]], [1, 3, 2, 7, 6, 5, 4]],
      [[[1, 2, null, 3]], [1, null, 2, null, 3]],
      [[[4, 4, 4]], [4, 4, 4]],
    ],
  },
  {
    slug: "two-sum",
    title: "Two Sum",
    types: { values: "array", target: "number" },
    cases: [
      [
        [[2, 7, 11, 15], 9],
        [0, 1],
      ],
      [
        [[3, 3], 6],
        [0, 1],
      ],
      [
        [[-4, 9, 1, 7], 3],
        [0, 3],
      ],
    ],
  },
  {
    slug: "same-tree",
    title: "Same Tree",
    types: { first: "binaryTree", second: "binaryTree" },
    cases: [
      [
        [
          [2, 1, 7],
          [2, 1, 7],
        ],
        true,
      ],
      [
        [
          [1, null, 2],
          [1, 2],
        ],
        false,
      ],
      [
        [
          [5, 5],
          [5, 4],
        ],
        false,
      ],
    ],
  },
  {
    slug: "leaf-similar-trees",
    title: "Leaf-Similar Trees",
    types: { first: "binaryTree", second: "binaryTree" },
    cases: [
      [
        [
          [4, 1, 3],
          [8, 1, 3],
        ],
        true,
      ],
      [
        [
          [2, 1, 3],
          [2, 3, 1],
        ],
        false,
      ],
      [[[5], [1, null, 5]], true],
    ],
  },
  {
    slug: "subtree-of-another-tree",
    title: "Subtree of Another Tree",
    types: { root: "binaryTree", target: "binaryTree" },
    cases: [
      [
        [
          [3, 4, 5, 1, 2],
          [4, 1, 2],
        ],
        true,
      ],
      [
        [
          [3, 4, 5, 1, 2, null, null, null, null, 0],
          [4, 1, 2],
        ],
        false,
      ],
      [[[1, 1], [1]], true],
    ],
  },
  {
    slug: "reverse-linked-list",
    title: "Reverse Linked List",
    types: { head: "linkedList" },
    cases: [
      [[[1, 2, 3]], [3, 2, 1]],
      [[[8]], [8]],
      [[[4, 4, 2]], [2, 4, 4]],
    ],
  },
  {
    slug: "reverse-linked-list-ii",
    title: "Reverse Linked List II",
    types: { head: "linkedList", left: "number", right: "number" },
    cases: [
      [
        [[1, 2, 3, 4, 5], 2, 4],
        [1, 4, 3, 2, 5],
      ],
      [[[8], 1, 1], [8]],
      [
        [[9, 7, 5], 1, 2],
        [7, 9, 5],
      ],
    ],
  },
  {
    slug: "binary-tree-level-order-traversal",
    title: "Binary Tree Level Order Traversal",
    types: { root: "binaryTree" },
    cases: [
      [[[3, 9, 20, null, null, 15, 7]], [[3], [9, 20], [15, 7]]],
      [[[1]], [[1]]],
      [[[5, 5, null, null, 4]], [[5], [5], [4]]],
    ],
  },
  {
    slug: "find-if-path-exists-in-graph",
    title: "Find if Path Exists in Graph",
    types: {
      vertices: "number",
      edges: "graph",
      start: "number",
      goal: "number",
    },
    cases: [
      [
        [
          4,
          [
            [0, 1],
            [2, 1],
            [2, 3],
          ],
          0,
          3,
        ],
        true,
      ],
      [
        [
          4,
          [
            [1, 0],
            [2, 3],
          ],
          1,
          3,
        ],
        false,
      ],
      [[3, [[0, 1]], 2, 2], true],
    ],
  },
  {
    slug: "shortest-path-in-binary-matrix",
    title: "Shortest Path in Binary Matrix",
    types: { grid: "matrix" },
    cases: [
      [
        [
          [
            [0, 1],
            [1, 0],
          ],
        ],
        2,
      ],
      [
        [
          [
            [1, 0],
            [0, 0],
          ],
        ],
        -1,
      ],
      [[[[0]]], 1],
    ],
  },
];
export const practiceSlug = (slug: string) => "practice-v1-" + slug;
export const practiceHref = (locale: Locales, slug: string) =>
  localePathForPage(
    locale,
    "/playground/" + practiceSlug(slug) + "/case-1/solution-1",
  ) + "?view=code";
