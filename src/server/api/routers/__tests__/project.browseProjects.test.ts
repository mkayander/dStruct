import type { Session } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCaller } from "#/server/api/root";
import { db } from "#/server/db/client";
import { offlineExamples } from "#/server/playground/offlineExamples";

const mocks = vi.hoisted(() => ({ list: vi.fn(), count: vi.fn() }));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("@vercel/edge-config", () => ({ getAll: vi.fn(async () => ({})) }));
vi.mock("#/server/db/client", () => ({
  db: { playgroundProject: { findMany: mocks.list, count: mocks.count } },
}));

const caller = (id?: string) =>
  createCaller({
    db,
    session: id
      ? ({ user: { id, isAdmin: false }, expires: "2030-01-01" } as Session)
      : null,
  }).project;

const publicTree = {
  ...offlineExamples[0]?.project,
  id: "tree",
  title: "Fir tree",
  slug: "tree",
  difficulty: "MEDIUM",
  isPublic: true,
  userId: "other",
  createdAt: "2001-02-01T00:00:00.000Z",
};
const publicArray = {
  ...publicTree,
  id: "array",
  slug: "array",
  category: "ARRAY",
  title: "Apple array",
  difficulty: "EASY",
  createdAt: "2001-01-01T00:00:00.000Z",
};
const draft = {
  ...publicTree,
  id: "draft",
  userId: "me",
  title: "Elm tree",
  slug: "draft",
  createdAt: new Date().toISOString(),
  isPublic: false,
};
const published = {
  ...publicArray,
  userId: "me",
  id: "published",
  slug: "published",
  title: "Banana array",
  difficulty: "HARD",
  createdAt: "2001-03-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockImplementation(({ where }) => {
    if (where.isPublic) return [publicTree, publicArray, published];
    if (where.userId === "me") return [draft, published];
    return [];
  });
});

describe("project.browseProjects", () => {
  it("queries only the viewer's rows and merges once before default ordering", async () => {
    const result = await caller("me").browseProjects({});
    expect(result.projects.map(({ id }) => id)).toEqual([
      "draft",
      "tree",
      "array",
      "published",
    ]);
    expect(result).toMatchObject({
      page: 1,
      pageSize: 20,
      total: 4,
      hasMore: false,
    });
    expect(mocks.list).toHaveBeenCalledTimes(2);
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "me" },
        select: expect.objectContaining({ userId: true }),
      }),
    );
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isPublic: true } }),
    );
    expect(mocks.count).not.toHaveBeenCalled();
    for (const row of result.projects) {
      expect(row).not.toHaveProperty("description");
      expect(row).not.toHaveProperty("userId");
      expect(row.createdAt).toMatch(/^\d{4}-/);
    }
  });

  it.each([
    [1, true, ["array", "published"]],
    [2, false, ["draft", "tree"]],
    [3, false, []],
  ] as const)(
    "paginates the combined list on page %i",
    async (page, hasMore, ids) => {
      const result = await caller("me").browseProjects({
        page,
        pageSize: 2,
        sortBy: "title",
      });
      expect(result).toMatchObject({ page, pageSize: 2, total: 4, hasMore });
      expect(result.projects.map(({ id }) => id)).toEqual(ids);
    },
  );

  it.each([
    ["title", "desc", ["tree", "draft", "published", "array"]],
    ["createdAt", "desc", ["draft", "published", "tree", "array"]],
    ["difficulty", "asc", ["array", "draft", "tree", "published"]],
    ["category", "desc", ["array", "published", "draft", "tree"]],
  ] as const)(
    "sorts by %s %s with title as a tiebreaker",
    async (sortBy, sortOrder, ids) => {
      const result = await caller("me").browseProjects({ sortBy, sortOrder });
      expect(result.projects.map(({ id }) => id)).toEqual(ids);
    },
  );

  it("combines case-insensitive trimmed search, categories and difficulties", async () => {
    const result = await caller("me").browseProjects({
      search: "   TREe ",
      categories: ["BINARY_TREE", "ARRAY"],
      difficulties: ["EASY", "MEDIUM"],
      pageSize: 1,
    });
    expect(result).toMatchObject({
      total: 2,
      hasMore: true,
      projects: [{ id: "draft" }],
    });
    const filtered = await caller("me").browseProjects({
      categories: ["ARRAY"],
      difficulties: ["EASY"],
    });
    expect(filtered.projects.map(({ id }) => id)).toEqual(["array"]);
  });

  it("ignores empty filters and applies the 30 day filter only when requested", async () => {
    const api = caller("me");
    const result = await api.browseProjects({
      categories: [],
      difficulties: [],
      search: " ",
      showOnlyNew: false,
    });
    expect(result.total).toBe(4);
    expect(
      (await api.browseProjects({ showOnlyNew: true })).projects.map(
        ({ id }) => id,
      ),
    ).toEqual(["draft"]);
  });

  it("limits mine to owned public and private projects without reading the catalog", async () => {
    const result = await caller("me").browseProjects({ showOnlyMine: true });
    expect(result.projects.map(({ id }) => id)).toEqual(["draft", "published"]);
    expect(mocks.list).toHaveBeenCalledTimes(1);
    expect(mocks.list.mock.calls[0]?.[0].where).toEqual({ userId: "me" });
  });

  it("ignores mine when anonymous and keeps other viewers' drafts out", async () => {
    for (const viewer of [undefined, "another"]) {
      const result = await caller(viewer).browseProjects({
        showOnlyMine: !viewer,
      });
      expect(result.projects.map(({ id }) => id)).toEqual([
        "tree",
        "array",
        "published",
      ]);
    }
    expect(mocks.list).toHaveBeenCalledTimes(3);
  });

  it("retains live visibility, titles and slugs when cached entries were renamed, deleted or made private", async () => {
    const renamed = {
      ...published,
      slug: "renamed",
      title: "New name",
      isPublic: false,
    };
    const deleted = { ...published, id: "deleted", slug: "deleted" };
    const displaced = { ...publicTree, id: "old", slug: renamed.slug };
    mocks.list.mockImplementation(({ where }) =>
      where.isPublic
        ? [publicTree, published, deleted, displaced]
        : [renamed, { ...draft, userId: "someone-else" }],
    );
    const api = caller("me");
    expect((await api.all()).map(({ slug }) => slug)).toEqual([
      "tree",
      "renamed",
    ]);
    expect(await api.allFiltered({ isPublic: false })).toMatchObject([
      { id: "published", title: "New name" },
    ]);
    expect(
      await api.allFiltered({ isPublic: true, category: "ARRAY" }),
    ).toEqual([]);
    expect((await api.allBrief()).map(({ slug }) => slug)).toEqual([
      "tree",
      "renamed",
    ]);
    expect((await api.browseProjects({ search: "Banana" })).total).toBe(0);
    expect((await api.browseProjects({ search: "new name" })).total).toBe(1);
  });

  it("fails closed when the personal query fails", async () => {
    mocks.list.mockImplementation(({ where }) =>
      where.userId ? Promise.reject(new Error("not available")) : [publicTree],
    );
    await expect(caller("me").browseProjects({})).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  });
});
