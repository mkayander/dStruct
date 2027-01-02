import { createHash } from "node:crypto";
import { expect, it } from "vitest";

import { LANDING_PLAYGROUND_DEMOS } from "#/features/homePage/lib/landingPlaygroundDemos";
import { graphExamples } from "#/features/studio/graphExamples";
import { lessonSlug } from "#/features/studio/lesson";
import { scenes } from "#/features/studio/manifest";
import { practice, practiceSlug } from "#/features/studio/practice";

import approved from "../../../../docs/promotion-fixtures.json";
import { studioProblem } from "../studioExamples";

function digest(value: string) {
  return createHash("sha256")
    .update(value.replace(/\r\n/g, "\n"))
    .digest("hex")
    .slice(0, 16);
}

it("requires fresh review for any change of source, fixture or featured case", () => {
  const slugs = [
    ...scenes.map((scene) => scene.slug),
    ...graphExamples.map((item) => item.slug),
    ...practice.map((item) => practiceSlug(item.slug)),
    "studio-prefix-v1",
    lessonSlug,
  ];
  const current = slugs.flatMap((slug) => {
    const target = studioProblem({ slug })!;
    const [solution] = target.solutions;
    expect(solution?.slug, slug).toBe("solution-1");
    return target.cases.map((item) => {
      const inputs = Object.values(item.args)
        .sort((left, right) => left.order - right.order)
        .map((arg) => arg.input);
      return {
        slug,
        case: item.slug,
        fixture: digest(JSON.stringify(inputs)),
        javascript: digest(solution!.code),
        python: digest(solution!.pythonCode),
      };
    });
  });
  expect(current).toEqual(
    approved.map(({ slug, case: caseName, fixture, javascript, python }) => ({
      slug,
      case: caseName,
      fixture,
      javascript,
      python,
    })),
  );
  for (const { href, id } of LANDING_PLAYGROUND_DEMOS) {
    const slug = href.split("/")[2]!;
    expect(
      current.some((row) => row.slug === slug && row.case === "case-1"),
      id,
    ).toBe(true);
    if (id === "trie")
      expect(studioProblem({ slug })?.project.title).toBe("Replace Words");
  }
});

it("requires valid endpoints and edges even when the answer is unreachable", () => {
  function inBounds(
    vertices: number,
    edges: number[][],
    start: number,
    goal: number,
  ) {
    return [start, goal, ...edges.flat()].every(
      (vertex) => Number.isInteger(vertex) && vertex >= 0 && vertex < vertices,
    );
  }
  expect(
    inBounds(
      4,
      [
        [0, 1],
        [0, 2],
        [3, 5],
        [5, 4],
        [4, 3],
      ],
      0,
      3,
    ),
  ).toBe(false);
  const graph = practice.find(
    (item) => item.slug === "find-if-path-exists-in-graph",
  )!;
  for (const [args] of graph.cases) {
    expect(inBounds(...(args as [number, number[][], number, number]))).toBe(
      true,
    );
  }
  expect(graph.cases.map(([, answer]) => answer)).toEqual(
    expect.arrayContaining([true, false]),
  );
});
