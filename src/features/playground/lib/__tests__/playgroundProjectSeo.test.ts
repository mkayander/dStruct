import { beforeEach, describe, expect, it, vi } from "vitest";

const mockFindMany = vi.fn();
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

vi.mock("#/server/db/client", () => ({
  db: {
    playgroundProject: {
      findMany: mockFindMany,
    },
  },
}));

describe("loadPublicProjectSeoFields", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindMany.mockResolvedValue([
      {
        slug: "two-sum",
        isPublic: true,
        title: "Two Sum",
        description: "Find two numbers",
      },
      { slug: "private", isPublic: false, title: "Private" },
    ]);
  });

  it("queries only public projects by slug", async () => {
    const { loadPublicProjectSeoFields } =
      await import("#/features/playground/lib/loadPublicProjectSeoFields");
    const result = await loadPublicProjectSeoFields("two-sum");

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isPublic: true },
      }),
    );
    expect(result).toEqual({
      title: "Two Sum",
      description: "Find two numbers",
    });
    expect(await loadPublicProjectSeoFields("private")).toBeNull();
  });
});

describe("publicProjectDetailsTag", () => {
  it("builds a stable tag per project ID", async () => {
    const { publicProjectDetailsTag } =
      await import("#/features/playground/lib/playgroundCacheTags");
    expect(publicProjectDetailsTag("project-id")).toBe(
      "playground-public-details:project-id",
    );
  });
});
