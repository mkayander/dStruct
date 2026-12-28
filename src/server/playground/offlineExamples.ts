import { z } from "zod";

import { ProjectCategory } from "#/server/db/generated/enums";

const exampleSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1),
    description: z.string().min(1),
    category: z.enum(ProjectCategory),
    isPublic: z.literal(true),
    offlinePublication: z.literal(true),
    args: z.record(
      z.string(),
      z.object({
        name: z.string(),
        input: z.string(),
        type: z.enum(["binaryTree", "array", "number"]),
        order: z.number().int().nonnegative(),
      }),
    ),
    code: z.string().min(1),
    pythonCode: z.string().min(1),
  })
  .strict();

const snapshotSchema = z
  .object({
    version: z.literal(1),
    published: z.iso.datetime(),
    examples: z.array(exampleSchema).min(1),
  })
  .strict();

// Only bundled first-party exercises are eligible. No dump data or account records.
export function readOfflineExamples(source: unknown) {
  const snapshot = snapshotSchema.safeParse(source);
  if (!snapshot.success) return [];
  const { published, examples } = snapshot.data;
  if (new Set(examples.map(({ slug }) => slug)).size !== examples.length)
    return [];
  return examples.map(
    ({ slug, title, description, category, args, code, pythonCode }) => {
      const id = `offline:v1:${slug}`;
      const dates = { createdAt: published, updatedAt: published };
      const child = { ...dates, projectId: id, order: 0, description: null };
      const project = {
        id,
        ...dates,
        slug,
        title,
        category,
        description,
        difficulty: null,
        lcLink: null,
        isPublic: true,
        isExample: true,
        userId: null,
        author: null,
        isNew: false,
      };
      return {
        project,
        cases: [
          {
            ...child,
            id: id + ":case",
            slug: "case-1",
            title: "Case 1",
            args,
            input: null,
          },
        ],
        solutions: [
          {
            ...child,
            id: id + ":solution",
            slug: "solution-1",
            title: "Solution 1",
            code,
            pythonCode,
            timeComplexity: null,
            spaceComplexity: null,
          },
        ],
      };
    },
  );
}

export const offlineExamples = readOfflineExamples({
  version: 1,
  published: "2026-12-28T00:00:00.000Z",
  examples: [
    {
      slug: "invert-binary-tree",
      title: "Invert Binary Tree",
      category: "BINARY_TREE",
      isPublic: true,
      offlinePublication: true,
      description:
        "Mirror a binary tree by swapping the two children of each node.",
      args: {
        root: {
          name: "root",
          type: "binaryTree",
          input: "[8,4,10,1,6,9,13]",
          order: 0,
        },
      },
      code: `return function mirror(root) {
  if (!root) return null;
  const left = root.left;
  root.left = mirror(root.right);
  root.right = mirror(left);
  return root;
};`,
      pythonCode: `def run(root):
    if root is not None:
        root.left, root.right = run(root.right), run(root.left)
    return root`,
    },
    {
      slug: "two-sum",
      title: "Two Sum",
      category: "ARRAY",
      isPublic: true,
      offlinePublication: true,
      description:
        "Find the indices of two different numbers whose sum equals the target.",
      args: {
        values: { name: "values", type: "array", input: "[4,3,6,8]", order: 0 },
        target: { name: "target", type: "number", input: "9", order: 1 },
      },
      code: `return function pair(values, target) {
  const seen = new Map();
  for (let index = 0; index < values.length; index++) {
    const needed = target - values[index];
    if (seen.has(needed)) return [seen.get(needed), index];
    seen.set(values[index], index);
  }
  return [];
};`,
      pythonCode: `def run(values, target):
    seen = {}
    for index, value in enumerate(values):
        if target - value in seen:
            return [seen[target - value], index]
        seen[value] = index
    return []`,
    },
  ],
});
