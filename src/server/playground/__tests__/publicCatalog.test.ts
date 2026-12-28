/* eslint-disable testing-library/no-await-sync-queries -- getBySlug is an async tRPC procedure, not a Testing Library query. */
import type { Session } from "next-auth";
import { cacheTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PUBLIC_PROJECTS_BRIEF_CACHE_TAG } from "#/features/playground/lib/playgroundCacheTags";
import { createCaller } from "#/server/api/root";
import { db } from "#/server/db/client";
import { getPlaygroundInitialData } from "#/server/playground/getPlaygroundInitialData";
import {
  offlineExamples,
  readOfflineExamples,
} from "#/server/playground/offlineExamples";
import {
  loadPublicCatalog,
  loadPublicProblem,
} from "#/server/playground/publicCatalog";

import sitemap from "#/app/sitemap";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  list: vi.fn(),
  detail: vi.fn(),
  editable: vi.fn(),
  getCase: vi.fn(),
  getSolution: vi.fn(),
  edit: vi.fn(),
  deleteMany: vi.fn(),
  revalidate: vi.fn(),
  life: vi.fn(),
  write: vi.fn(),
}));
vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: mocks.life,
  revalidateTag: mocks.revalidate,
}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("#/server/auth/getRequestSession", () => ({
  getRequestSession: mocks.session,
}));
vi.mock("@vercel/edge-config", () => ({ getAll: vi.fn(async () => ({})) }));
vi.mock("#/server/db/client", () => ({
  db: {
    playgroundProject: {
      findMany: mocks.list,
      findUnique: mocks.detail,
      findUniqueOrThrow: mocks.editable,
      update: mocks.edit,
      deleteMany: mocks.deleteMany,
    },
    playgroundTestCase: {
      findUniqueOrThrow: mocks.getCase,
      update: mocks.write,
      delete: mocks.write,
    },
    playgroundSolution: {
      findUniqueOrThrow: mocks.getSolution,
      update: mocks.write,
      delete: mocks.write,
    },
    $transaction: vi.fn(async (items: unknown[]) => Promise.all(items)),
  },
}));

const caller = (id?: string, isAdmin = false) =>
  createCaller({
    db,
    session: id
      ? ({ user: { id, isAdmin }, expires: "2030-01-01" } as Session)
      : null,
  }).project;

const published = {
  ...offlineExamples[0]?.project,
  id: "public",
  isPublic: true,
  slug: "example",
  title: "Example",
  userId: "owner",
};
const hidden = { ...published, id: "private", slug: "hidden", isPublic: false };
const child = {
  id: "case",
  slug: "case-1",
  projectId: "public",
  order: 0,
  title: "Case 1",
  args: {},
};
const solution = {
  ...child,
  id: "solution",
  slug: "solution-1",
  code: "return () => 1",
  pythonCode: null,
};
const unavailable = Object.assign(new Error("offline"), { code: "P1001" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockResolvedValue([published, hidden]);
  mocks.detail.mockResolvedValue({
    cases: [child, { ...child, projectId: hidden.id, slug: "secret-case" }],
    solutions: [
      solution,
      { ...solution, projectId: hidden.id, slug: "secret-code" },
    ],
  });
  mocks.editable.mockResolvedValue(published);
  mocks.write.mockResolvedValue(child);
});

describe("anonymous reads", () => {
  it("keeps live results for one day under independent index and detail tags", async () => {
    await loadPublicProblem({ slug: published.slug });
    expect(vi.mocked(cacheTag).mock.calls).toEqual([
      [PUBLIC_PROJECTS_BRIEF_CACHE_TAG],
      ["playground-public-details:public"],
    ]);
    expect(mocks.life).toHaveBeenCalledTimes(2);
    for (const [policy] of mocks.life.mock.calls)
      expect(policy).toEqual({ stale: 0, revalidate: 86399, expire: 86400 });
    mocks.detail.mockResolvedValueOnce(null);
    expect(await loadPublicProblem({ slug: published.slug })).toBeNull();
    expect(mocks.life).toHaveBeenLastCalledWith(
      expect.objectContaining({ expire: 5 }),
    );
  });

  it("strips enumerable Prisma symbols from cached parents, authors and nested children", async () => {
    const inspect = Symbol.for("nodejs.util.inspect.custom");
    const metadata = { [inspect]: () => "Prisma result" };
    const author = { id: "owner", name: "Author", bucketImage: null };
    const args = { values: { name: "values", input: "[4,3]", ...metadata } };
    mocks.list.mockResolvedValue([
      { ...published, author: { ...author, ...metadata }, ...metadata },
    ]);
    mocks.detail.mockResolvedValue({
      cases: [{ ...child, args, ...metadata }],
      solutions: [{ ...solution, ...metadata }],
    });

    const result = await loadPublicProblem({ slug: published.slug });
    expect(result?.project.author).toStrictEqual(author);
    expect(result?.project.createdAt).toEqual(published.createdAt);
    expect(result?.cases[0]?.args).toStrictEqual({
      values: { name: "values", input: "[4,3]" },
    });
    for (const row of [
      result?.project,
      result?.project.author,
      result?.cases[0],
      result?.solutions[0],
    ]) {
      expect(Object.getOwnPropertySymbols(row)).toEqual([]);
    }
  });

  it("only exposes the published parent and its linked cases and solutions", async () => {
    const api = caller();
    expect((await api.allBrief()).map((project) => project.id)).toEqual([
      "public",
    ]);
    expect(await api.allFiltered({ isPublic: false })).toEqual([]);
    const project = await api.getBySlug("example");
    expect(project.cases.map((item) => item.slug)).toEqual(["case-1"]);
    expect(project.solutions.map((item) => item.slug)).toEqual(["solution-1"]);
    expect(project.solutions[0]).not.toHaveProperty("code");
    expect(mocks.detail).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: "example", id: "public", isPublic: true },
      }),
    );
    expect(
      (await api.getSolutionBySlug({ projectId: "public", slug: "solution-1" }))
        .code,
    ).toBe(solution.code);
    await expect(api.getBySlug("hidden")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      api.getCaseBySlug({ projectId: "private", slug: "case-1" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      api.getSolutionBySlug({ projectId: "public", slug: "secret-code" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.getCase).not.toHaveBeenCalled();
    expect(mocks.getSolution).not.toHaveBeenCalled();
  });

  it("applies anonymous search, sorting and pagination to a projected list", async () => {
    mocks.list.mockResolvedValue([
      published,
      { ...published, id: "other", title: "Another Example" },
    ]);
    const result = await caller().browseProjects({
      page: 1,
      pageSize: 1,
      search: "  EXAMPLE ",
      sortBy: "title",
    });
    expect(result).toMatchObject({
      total: 2,
      hasMore: true,
      projects: [{ id: "other" }],
    });
    expect(result.projects[0]).not.toHaveProperty("description");
    expect(result.projects[0]?.createdAt).toMatch(/^\d{4}-/);
  });

  it("drops revoked and renamed slugs, even when children disappear between reads", async () => {
    expect(
      (await sitemap()).some((entry) => entry.url.endsWith("/example")),
    ).toBe(true);
    mocks.detail.mockResolvedValueOnce(null);
    expect(await loadPublicProblem({ slug: "example" })).toBeNull();
    mocks.list.mockResolvedValue([{ ...published, slug: "new" }]);
    expect(
      (await sitemap()).some((entry) => entry.url.endsWith("/example")),
    ).toBe(false);
    expect((await sitemap()).some((entry) => entry.url.endsWith("/new"))).toBe(
      true,
    );
    mocks.list.mockResolvedValue([]);
    expect((await sitemap()).some((entry) => entry.url.endsWith("/new"))).toBe(
      false,
    );
  });

  it("hydrates a signed-in reader from public details and their own brief rows", async () => {
    mocks.session.mockResolvedValue({ user: { id: "reader" } });
    mocks.list.mockImplementation(({ where }) =>
      where.userId === "reader"
        ? [{ ...hidden, userId: "reader", title: "Reader draft" }]
        : [published],
    );
    const data = await getPlaygroundInitialData(
      "example",
      "case-1",
      "solution-1",
    );
    expect(data.allBrief.map(({ id }) => id)).toEqual(["public", "private"]);
    expect(data.projectBySlug?.id).toBe("public");
    expect(data.caseBySlug?.id).toBe(child.id);
    expect(data.solutionBySlug?.code).toBe(solution.code);
    expect(mocks.editable).not.toHaveBeenCalled();
    expect(mocks.getCase).not.toHaveBeenCalled();
    expect(mocks.getSolution).not.toHaveBeenCalled();
    expect(
      mocks.list.mock.calls.filter(([args]) => args.where.userId),
    ).toHaveLength(1);
    expect((await caller().allBrief()).map(({ id }) => id)).toEqual(["public"]);
  });

  it.each([
    ["owner", false, "example", "public"],
    ["owner", false, "hidden", "private"],
    ["second-user", false, "hidden", "private"],
    ["admin", true, "hidden", "private"],
    ["admin", true, "example", "public"],
  ] as const)(
    "keeps editable and unpublished reads scoped to %s (admin %s, slug %s)",
    async (userId, isAdmin, slug, projectId) => {
      const api = caller(userId, isAdmin);
      mocks.getCase.mockResolvedValue(child);
      mocks.getSolution.mockResolvedValue({
        ...solution,
        project: { category: "ARRAY" },
      });
      await api.getBySlug(slug);
      await api.getCaseBySlug({ projectId, slug: "case-1" });
      await api.getSolutionBySlug({ projectId, slug: "solution-1" });
      const visibility = isAdmin
        ? undefined
        : { OR: [{ isPublic: true }, { userId }] };
      expect(mocks.editable.mock.calls[0]?.[0].where).toEqual({
        slug,
        ...visibility,
      });
      for (const read of [mocks.getCase, mocks.getSolution]) {
        expect(read.mock.calls[0]?.[0].where.project).toEqual(visibility);
      }
      expect(mocks.detail).not.toHaveBeenCalled();
    },
  );

  it("expires the cache immediately for case edits, reorder and deletion, scoped to the authorized project", async () => {
    const api = caller("owner");
    const projectId = published.id;
    await api.updateCase({ projectId, caseId: "case", title: "New title" });
    await api.reorderCases({ projectId, caseIds: ["case"] });
    await api.deleteCase({ projectId, caseId: "case" });
    await api.updateSolution({
      projectId,
      solutionId: "solution",
      code: "return 1",
    });
    await api.reorderSolutions({ projectId, solutionIds: ["solution"] });
    await api.deleteSolution({ projectId, solutionId: "solution" });
    expect(mocks.write).toHaveBeenCalledTimes(6);
    for (const [args] of mocks.write.mock.calls)
      expect(args.where.projectId).toBe(projectId);
    expect(mocks.revalidate).toHaveBeenCalledTimes(6);
    for (const args of mocks.revalidate.mock.calls)
      expect(args).toEqual(["playground-public-details:public", { expire: 0 }]);
  });

  it("keeps public entries warm for private and failed child writes", async () => {
    const api = caller("owner");
    mocks.editable.mockResolvedValueOnce(hidden);
    await api.updateCase({
      projectId: hidden.id,
      caseId: "case",
      title: "Personal",
    });
    mocks.write.mockRejectedValueOnce(new Error("Failed write"));
    await expect(
      api.deleteCase({ projectId: published.id, caseId: "case" }),
    ).rejects.toThrow();
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("invalidates old and new names, including on visibility changes", async () => {
    const api = caller("owner");
    mocks.detail.mockResolvedValue(published);
    mocks.edit.mockResolvedValueOnce({ ...published, slug: "renamed" });
    await api.update({ projectId: published.id, slug: "renamed" });
    expect(mocks.edit).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: published.id, isPublic: true } }),
    );
    expect(mocks.revalidate).toHaveBeenCalledWith(
      "playground-public-details:public",
      { expire: 0 },
    );
    expect(mocks.revalidate).toHaveBeenCalledWith(
      PUBLIC_PROJECTS_BRIEF_CACHE_TAG,
      { expire: 0 },
    );
    mocks.revalidate.mockClear();
    mocks.edit.mockResolvedValueOnce({ ...published, isPublic: false });
    await api.update({ projectId: published.id, isPublic: false });
    expect(mocks.revalidate).toHaveBeenCalledWith(
      "playground-public-details:public",
      { expire: 0 },
    );
    expect(mocks.revalidate).toHaveBeenCalledWith(
      PUBLIC_PROJECTS_BRIEF_CACHE_TAG,
      { expire: 0 },
    );
  });

  it("expires the index once and only the affected public details for bulk deletion", async () => {
    mocks.list.mockResolvedValueOnce([{ id: "first" }, { id: "second" }]);
    mocks.deleteMany.mockResolvedValueOnce({ count: 3 });
    expect(await caller("owner").deleteAll()).toEqual({ count: 3 });
    expect(mocks.list).toHaveBeenCalledWith({
      where: { userId: "owner", isPublic: true },
      select: { id: true },
    });
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { userId: "owner" },
    });
    expect(mocks.revalidate.mock.calls).toEqual([
      [PUBLIC_PROJECTS_BRIEF_CACHE_TAG, { expire: 0 }],
      ["playground-public-details:first", { expire: 0 }],
      ["playground-public-details:second", { expire: 0 }],
    ]);
  });
});

describe("outage and recovery", () => {
  it("recognizes Neon compute quota inside Prisma P2010 without masking unrelated SQL errors", async () => {
    const originalMessage =
      "Your compute or project has exceeded the quota. Upgrade your plan to increase limits.";
    const failure = {
      code: "P2010",
      meta: {
        driverAdapterError: { cause: { kind: "postgres", originalMessage } },
      },
    };
    mocks.list.mockRejectedValueOnce(failure);
    expect((await loadPublicCatalog()).offline).toBe(true);
    mocks.list.mockRejectedValueOnce({
      code: "P2010",
      message: originalMessage,
    });
    expect((await loadPublicCatalog()).offline).toBe(true);
    const denied = {
      code: "P2010",
      meta: {
        driverAdapterError: {
          cause: { kind: "postgres", originalMessage: "permission denied" },
        },
      },
    };
    mocks.list.mockRejectedValueOnce(denied);
    await expect(loadPublicCatalog()).rejects.toBe(denied);
  });
  it("rechecks live visibility on cache quota exhaustion and fails closed for denied reads", async () => {
    const rejectCache = () =>
      vi.mocked(cacheTag).mockImplementationOnce(() => {
        throw new Error("Runtime cache quota exceeded");
      });
    rejectCache();
    expect((await loadPublicCatalog()).projects.map((item) => item.id)).toEqual(
      ["public"],
    );
    rejectCache();
    mocks.list.mockRejectedValueOnce(unavailable);
    expect((await loadPublicCatalog()).offline).toBe(true);
    rejectCache();
    const denied = Object.assign(new Error("Permission denied"), {
      code: "42501",
    });
    mocks.list.mockRejectedValueOnce(denied);
    await expect(loadPublicCatalog()).rejects.toBe(denied);
  });
  it("excludes unapproved records and their nested children, and tolerates a missing snapshot", () => {
    expect(readOfflineExamples(undefined)).toEqual([]);
    const sample = offlineExamples[0];
    const snapshot = {
      version: 1,
      published: "2026-12-28T00:00:00.000Z",
      examples: [
        {
          slug: "private",
          category: "ARRAY",
          title: "Private",
          description: "Hidden",
          isPublic: false,
          offlinePublication: true,
          args: sample?.cases[0]?.args,
          code: "secret",
          pythonCode: "secret",
        },
      ],
    };
    expect(readOfflineExamples(snapshot)).toEqual([]);
  });
  it("serves only first-party data on connection or quota failure, and live records on recovery", async () => {
    mocks.list.mockRejectedValue(unavailable);
    const api = caller();
    const [example] = await api.allBrief();
    expect(example?.id).toBe("offline:v1:invert-binary-tree");
    const project = await api.getBySlug("invert-binary-tree");
    const problem = await api.getSolutionBySlug({
      projectId: project.id,
      slug: "solution-1",
    });
    expect(problem.code).toContain("mirror");
    expect(mocks.life).toHaveBeenCalledWith(
      expect.objectContaining({ expire: 5 }),
    );
    expect(
      (await sitemap()).every((entry) => !entry.url.includes("/playground/")),
    ).toBe(true);
    mocks.list.mockRejectedValueOnce(new Error("Compute time quota exceeded"));
    expect((await loadPublicCatalog()).offline).toBe(true);
    mocks.list.mockResolvedValue([published]);
    expect((await api.allBrief()).map((item) => item.id)).toEqual(["public"]);
  });
  it("maintains sample IDs across a cold detail miss with a warm index", async () => {
    mocks.list.mockResolvedValue([{ ...published, slug: "two-sum" }]);
    mocks.detail.mockRejectedValue(unavailable);
    const api = caller();
    const project = await api.getBySlug("two-sum");
    expect(project.id).toBe("offline:v1:two-sum");
    expect(
      (await api.getCaseBySlug({ projectId: project.id, slug: "case-1" }))
        .projectId,
    ).toBe(project.id);
  });
  it("does not mask missing rows, authorization errors or authenticated failures", async () => {
    const denied = Object.assign(new Error("Access denied"), { code: "42501" });
    mocks.list.mockResolvedValueOnce([]);
    expect(await loadPublicProblem({ slug: "two-sum" })).toBeNull();
    mocks.list.mockRejectedValueOnce(denied);
    await expect(loadPublicCatalog()).rejects.toBe(denied);
    mocks.list.mockRejectedValue(unavailable);
    await expect(caller("owner").allBrief()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  it("never substitutes a sample for a signed-in editor or viewer during an outage", async () => {
    mocks.list.mockResolvedValue([{ ...published, slug: "two-sum" }]);
    mocks.detail.mockRejectedValue(unavailable);
    mocks.editable.mockRejectedValue(unavailable);
    for (const id of ["owner", "reader"]) {
      await expect(caller(id).getBySlug("two-sum")).rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
      });
    }
    expect(mocks.detail).toHaveBeenCalledTimes(1);
    mocks.list.mockImplementation(({ where }) =>
      where.isPublic ? Promise.reject(unavailable) : [],
    );
    await expect(caller("reader").allBrief()).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
  });
});
