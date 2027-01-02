import { configureStore } from "@reduxjs/toolkit";
import { renderHook, waitFor } from "@testing-library/react";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";

import { argumentObjectValidator } from "#/entities/argument/lib/argumentObjectValidator";
import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { caseSlice } from "#/entities/argument/model/caseSlice";
import {
  matchesExpectedSequence,
  reviewedExpectation,
} from "#/features/codeRunner/lib/checkResult";
import { requestWorkerAction } from "#/features/codeRunner/lib/workers/codeExecWorkerInterface";
import { graphExamples, graphInputs } from "#/features/studio/graphExamples";
import { scenes } from "#/features/studio/manifest";
import { practice } from "#/features/studio/practice";
import { fixture, recording } from "#/features/studio/recording";
import { useArgumentsParsing } from "#/features/treeViewer/hooks/useArgumentsParsing";
import { ProjectCategory } from "#/server/db/generated/enums";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";
import { rootReducer } from "#/store/rootReducer";

import { authoredExercises } from "../authoredExercises";
import { offlineExamples, readOfflineExamples } from "../offlineExamples";
import { practiceExamples } from "../practiceExamples";
import { studioProblem } from "../studioExamples";

const reviews = practiceExamples.flatMap(
  ({ project, cases, solutions }, index) =>
    cases.map(({ args }, number) => ({
      example: {
        slug: project.slug,
        code: solutions[0]!.code,
        pythonCode: solutions[0]!.pythonCode,
        args,
      },
      expected: practice[index]!.cases[number]![1],
    })),
);
const maze = studioProblem({ slug: scenes[2].slug })!;
const mazeChecks = [
  {
    input: [
      [0, 1],
      [1, 0],
    ],
    expected: [],
  },
  {
    input: [
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 0],
    ],
    expected: [],
  },
  { input: [[0], [0]], expected: [0, 1] },
].map(({ input, expected }) => ({
  example: {
    slug: scenes[2].slug,
    code: maze.solutions[0]!.code,
    pythonCode: maze.solutions[0]!.pythonCode,
    args: {
      maze: { ...maze.cases[0]!.args.maze!, input: JSON.stringify(input) },
    },
  },
  expected,
}));
const originals = [
  { slug: "invert-binary-tree", expected: [8, 10, 4, 13, 9, 6, 1] },
  { slug: "two-sum", expected: [1, 2] },
].map(({ slug, expected }) => {
  const item = offlineExamples.find(({ project }) => project.slug === slug)!;
  return {
    example: {
      slug,
      code: item.solutions[0]!.code,
      pythonCode: item.solutions[0]!.pythonCode,
      args: item.cases[0]!.args,
    },
    expected,
  };
});
const verified = [
  ...originals,
  ...reviews,
  ...mazeChecks,
  ...authoredExercises,
  ...graphExamples.map((graph) => {
    const item = studioProblem({ slug: graph.slug })!;
    return {
      example: {
        slug: graph.slug,
        args: item.cases[0]!.args,
        code: item.solutions[0]!.code,
        pythonCode: item.solutions[0]!.pythonCode,
      },
      expected: graphInputs(graph).expected,
    };
  }),
  ...scenes.map((scene) => {
    const item = studioProblem({ slug: scene.slug })!;
    return {
      example: {
        slug: scene.slug,
        args: item.cases[0]!.args,
        code: item.solutions[0]!.code,
        pythonCode: item.solutions[0]!.pythonCode,
      },
      expected: fixture(scene).expected,
    };
  }),
];

vi.mock("#/features/codeRunner/hooks/useSolutionParameterNames", () => ({
  useSolutionParameterNames: () => undefined,
}));

const edition = {
  version: 2,
  published: "2026-12-28T00:00:00.000Z",
  examples: authoredExercises.map(({ example }) => example),
};

describe("offline publication", () => {
  it("covers every category using only public catalog slugs and independent IDs", () => {
    const dump = JSON.parse(
      readFileSync(path.join(process.cwd(), "public-dumps/main.json"), "utf8"),
    ) as {
      projects: Record<
        string,
        { slug: string; isPublic: boolean; category: string }
      >;
    };
    const publicSlugs = new Map(
      Object.values(dump.projects)
        .filter((project) => project.isPublic === true)
        .map((project) => [project.slug, project.category]),
    );
    expect(offlineExamples.length).toBeGreaterThan(0);
    expect(
      new Set(offlineExamples.map(({ project }) => project.slug)).size,
    ).toBe(offlineExamples.length);
    expect(
      new Set(offlineExamples.map(({ project }) => project.category)),
    ).toEqual(new Set(Object.values(ProjectCategory)));
    for (const { project, cases, solutions } of offlineExamples) {
      expect(publicSlugs.get(project.slug), project.slug).toBe(
        project.category,
      );
      expect(project).toMatchObject({
        isPublic: true,
        userId: null,
        author: null,
        lcLink: null,
      });
      expect(project.id).toMatch(/^offline:v[12]:/);
      expect(cases).toMatchObject([
        { projectId: project.id, id: project.id + ":case", slug: "case-1" },
      ]);
      expect(solutions).toMatchObject([
        {
          projectId: project.id,
          id: project.id + ":solution",
          slug: "solution-1",
        },
      ]);
    }
  });
  it("rejects unpublished, malformed, duplicated or substituted records even with a valid slug", () => {
    expect(
      readOfflineExamples(JSON.parse(JSON.stringify(edition))),
    ).toHaveLength(authoredExercises.length);
    const [first, ...remaining] = edition.examples;
    for (const changes of [
      { isPublic: false },
      { offlinePublication: false },
      { userId: "owner" },
      { author: { name: "owner" } },
      { code: "return () => 1" },
      { slug: remaining[0]?.slug },
      { args: { root: { ...first?.args.root, input: "invalid" } } },
    ]) {
      expect(
        readOfflineExamples({
          ...edition,
          examples: [{ ...first, ...changes }, ...remaining],
        }),
      ).toEqual([]);
    }
    expect(readOfflineExamples({ ...edition, version: 3 })).toEqual([]);
  });
});

const python = ["python", "python3"].find(
  (binary) => spawnSync(binary, ["-c", "pass"]).status === 0,
);
describe("authored exercise answers", () => {
  it("verifies three independently specified cases for each of ten practice exercises", () => {
    expect(practiceExamples).toHaveLength(10);
    expect(reviews).toHaveLength(30);
    for (const item of practiceExamples) {
      expect(item.cases.map((entry) => entry.slug)).toEqual([
        "case-1",
        "case-2",
        "case-3",
      ]);
      expect(studioProblem({ id: item.project.id })).toBe(item);
      expect(studioProblem({ slug: item.project.slug })).toBe(item);
    }
  });
  it.skipIf(!python)(
    "runs every Python solution with the tracked Python harness",
    () => {
      const input = verified.map(({ example, expected }) => ({
        slug: example.slug,
        code: example.pythonCode,
        expected,
        args: Object.values(example.args)
          .sort((left, right) => left.order - right.order)
          .map(({ type, input }) => ({
            type,
            value: type === "string" ? input : JSON.parse(input),
          })),
      }));
      const program = `
import ast, json, sys
from exec import safe_exec

for exercise in json.load(sys.stdin):
    for arg in exercise["args"]:
        if arg["type"] == "binaryTree" and arg["value"]:
            values = arg["value"]
            arg["value"] = {
                "levelOrder": values,
                "nodeIds": [str(index) if value is not None else None for index, value in enumerate(values)],
                "treeName": "root",
            }
    result = safe_exec(exercise["code"],exercise["args"],separate_console=True)
    if result["error"]:
        print(exercise["slug"],result["error"]["message"])
        continue
    output = result["output"]
    if "reverse-linked-list" in exercise["slug"]:
        output = "[" + output.replace(" -> ", ",") + "]"
    if "invert-binary-tree" in exercise["slug"]:
        output = output.replace("null", "None")
    try:
        actual = ast.literal_eval(output)
    except (SyntaxError, ValueError):
        actual = output
    if actual != exercise["expected"]:
        print(exercise["slug"], output, "expected", exercise["expected"])
`;
      const result = spawnSync(python!, ["-c", program], {
        cwd: path.join(process.cwd(), "src/packages/dstruct-runner/python"),
        input: JSON.stringify(input),
        encoding: "utf8",
        timeout: 10000,
      });
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toBe("");
    },
    15000,
  );
  it("runs every JavaScript solution with parsed playground arguments and the tracked worker", async () => {
    const worker = new Worker(
      new URL(
        "../../../features/codeRunner/lib/workers/codeExec.worker.ts",
        import.meta.url,
      ),
    );
    try {
      for (const { example, expected } of verified) {
        const caseArgs = Object.values(example.args)
          .sort((left, right) => left.order - right.order)
          .map((argument) => argumentObjectValidator.parse(argument));
        const store = configureStore({ reducer: rootReducer });
        store.dispatch(
          caseSlice.actions.setArguments({
            projectId: example.slug,
            caseId: "case",
            data: caseArgs,
          }),
        );
        const { unmount } = renderHook(() => useArgumentsParsing(), {
          wrapper: ({ children }: { children: ReactNode }) => (
            <Provider store={store}>{children}</Provider>
          ),
        });
        await waitFor(() =>
          expect(
            caseArgs
              .filter((argument) => argument.type === ArgumentType.BINARY_TREE)
              .every(
                (argument) =>
                  store.getState().testCase.info[argument.name]?.isParsed,
              ),
          ).toBe(true),
        );
        const state = store.getState();
        unmount();
        const response = await requestWorkerAction(worker, "run", {
          type: "run",
          code: example.code,
          caseArgs,
          arrayStore: structuredClone(state.arrayStructure),
          treeStore: structuredClone(state.treeNode),
        }).catch((error: Error) => ({ output: error.message }));
        if (example.slug === "practice-v1-invert-binary-tree") {
          const structures = {
            caseArgs,
            arrayStore: state.arrayStructure,
            treeStore: state.treeNode,
          };
          const original = structuredClone(structures);
          for (const count of [1, 2, 3, 4]) {
            const benchmark = await requestWorkerAction(worker, "benchmark", {
              type: "benchmark",
              code: example.code,
              structures,
              count,
              input: [],
            });
            expect(benchmark.output).toBe(response.output);
            expect(benchmark.results).toHaveLength(count);
            expect(structures).toEqual(original);
          }
        }
        const ring = scenes.find(
          (scene) => scene.slug === example.slug && scene.mode === 0,
        );
        if (ring) {
          // Compare writes by node identity. Reads make the two timelines different lengths.
          const writes =
            "callstack" in response
              ? response.callstack?.flatMap((frame) =>
                  frame.name === "setVal"
                    ? [{ node: frame.nodeId, value: Number(frame.args.value) }]
                    : [],
                )
              : [];
          const ids = state.arrayStructure.values!.nodes.ids;
          const expectedWrites = recording(ring)
            .steps.slice(0, -1)
            .flatMap((step) => [
              { node: ids[step.i!], value: step.a![step.j!] },
              { node: ids[step.j!], value: step.a![step.i!] },
            ]);
          expect(writes, example.slug).toEqual(expectedWrites);
        }
        if ("callstack" in response) {
          expect(
            () => structuredClone(response.callstack),
            example.slug,
          ).not.toThrow();
        }
        if (
          example.slug.startsWith("practice-v1-") ||
          example.slug.startsWith("studio-graph-")
        ) {
          const checked = reviewedExpectation(
            example.slug,
            caseArgs,
            state.treeNode,
          );
          expect.soft(checked, example.slug).toBe(JSON.stringify(expected));
          expect
            .soft(
              matchesExpectedSequence(
                response.output ?? "",
                JSON.stringify(expected),
                example.slug,
              ),
              example.slug,
            )
            .toBe(true);
        }
        expect
          .soft(response.output, example.slug)
          .toBe(
            example.slug.includes("reverse-linked-list") &&
              Array.isArray(expected)
              ? "[" + expected.join(" -> ") + "]"
              : example.slug === "invert-binary-tree" ||
                  example.slug === scenes[1].slug ||
                  example.slug === "practice-v1-invert-binary-tree"
                ? "Binary Tree " + JSON.stringify(expected)
                : safeStringify(expected),
          );
      }
    } finally {
      worker.terminate();
    }
  }, 30000);
});
