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
import { requestWorkerAction } from "#/features/codeRunner/lib/workers/codeExecWorkerInterface";
import { scenes } from "#/features/studio/manifest";
import { fixture } from "#/features/studio/recording";
import { useArgumentsParsing } from "#/features/treeViewer/hooks/useArgumentsParsing";
import { ProjectCategory } from "#/server/db/generated/enums";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";
import { rootReducer } from "#/store/rootReducer";

import { authoredExercises } from "../authoredExercises";
import { offlineExamples, readOfflineExamples } from "../offlineExamples";
import { studioProblem } from "../studioExamples";

const verified = [
  ...authoredExercises,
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
    expect(offlineExamples).toHaveLength(50);
    expect(
      new Set(offlineExamples.map(({ project }) => project.slug)).size,
    ).toBe(50);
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
    ).toHaveLength(48);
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
    result = safe_exec(exercise["code"],exercise["args"],separate_console=True)
    if result["error"]:
        print(exercise["slug"],result["error"]["message"])
        continue
    output = result["output"]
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
        expect
          .soft(response.output, example.slug)
          .toBe(
            example.slug === scenes[1].slug
              ? "Binary Tree " + JSON.stringify(expected)
              : safeStringify(expected),
          );
      }
    } finally {
      worker.terminate();
    }
  }, 30000);
});
