import { describe, expect, it, vi } from "vitest";

const mockRevalidateTag = vi.fn();

vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => mockRevalidateTag(...args),
}));

describe("playgroundProjectSeoCache", () => {
  it("revalidates public list when a public project changes", async () => {
    const { revalidatePublicPlaygroundProject } =
      await import("#/features/playground/lib/playgroundProjectSeoCache");

    revalidatePublicPlaygroundProject("project-id");

    expect(mockRevalidateTag).toHaveBeenCalledWith(
      "playground-public-details:project-id",
      { expire: 0 },
    );
    expect(mockRevalidateTag).toHaveBeenCalledWith(
      "playground-public-projects-brief",
      { expire: 0 },
    );
  });
});
