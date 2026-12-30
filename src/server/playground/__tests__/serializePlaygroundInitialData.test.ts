import { describe, expect, it } from "vitest";

import { unpackPlaygroundData } from "#/features/playground/lib/playgroundHydration";
import type { PlaygroundInitialData } from "#/server/playground/getPlaygroundInitialData";
import { serializePlaygroundInitialData } from "#/server/playground/serializePlaygroundInitialData";

const brief = {
  id: "offline:v1:two-sum",
  title: "Two Sum",
  slug: "two-sum",
  createdAt: "2026-12-28T00:00:00.000Z",
  category: "ARRAY",
  difficulty: null,
  author: null,
  isNew: false,
} as const;

const data: PlaygroundInitialData = {
  allBrief: [
    brief,
    {
      ...brief,
      id: "personal",
      title: "Résumé <A> & B",
      slug: "old-slug",
      author: { id: "viewer", name: null, bucketImage: "avatar" },
      difficulty: "HARD",
      isNew: true,
    },
  ],
  projectBySlug: null,
  caseBySlug: null,
  solutionBySlug: null,
};

describe("playground hydration", () => {
  it("preserves order, custom slugs, authors and offline IDs across serialization", () => {
    const { initialData } = serializePlaygroundInitialData(data);
    expect(
      unpackPlaygroundData(JSON.parse(JSON.stringify(initialData))),
    ).toStrictEqual(data);
    expect(
      unpackPlaygroundData({ ...initialData, allBrief: [] }).allBrief,
    ).toEqual([]);
  });

  it("shrinks large brief lists without changing the query data", () => {
    const catalog = {
      ...data,
      allBrief: Array.from({ length: 400 }, (_, index) => ({
        ...brief,
        id: "project-" + index,
        title: "Exercise " + index,
        slug: "exercise-" + index,
      })),
    };
    const { initialData } = serializePlaygroundInitialData(catalog);
    expect(JSON.stringify(initialData).length).toBeLessThan(
      JSON.stringify(catalog).length * 0.65,
    );
    expect(unpackPlaygroundData(initialData)).toStrictEqual(catalog);
  });
});
