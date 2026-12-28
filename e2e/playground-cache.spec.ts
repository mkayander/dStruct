import { expect, test } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomUUID } from "node:crypto";

import { PrismaClient } from "../src/server/db/generated/client";

// Explicit opt-in only. Never mutate a preview deployment or a remote database.
test("published catalog tracks edits and revocation without sharing private data", async ({
  request,
  baseURL,
}) => {
  test.skip(
    process.env.PLAYGROUND_CACHE_FIXTURE !== "true",
    "Needs a disposable local database",
  );
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (
    !baseURL ||
    !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(baseURL) ||
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.search ||
    !/^\/dstruct_(dev|test|public_reads)$/.test(database.pathname)
  ) {
    throw new Error(
      "Expected a disposable loopback dStruct database and a loopback app server",
    );
  }
  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.href }),
  });
  const owner = randomUUID();
  const other = randomUUID();
  const slug = "fixture-" + randomUUID();
  const renamed = "renamed-" + slug;
  const ids: string[] = [];
  const projectId = randomUUID();
  const headers = (token?: string): Record<string, string> =>
    token ? { cookie: "next-auth.session-token=" + token } : {};
  const read = (name: string, input: unknown, token?: string) =>
    request.get("/api/trpc/project." + name, {
      params: { input: JSON.stringify({ json: input }) },
      headers: headers(token),
      maxRedirects: 0,
    });
  const edit = async (name: string, data: Record<string, unknown>) => {
    const response = await request.post("/api/trpc/project." + name, {
      data: { json: { projectId, ...data } },
      headers: headers(owner),
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);
  };
  const xml = async () => (await request.get("/sitemap.xml")).text();
  const caseId = randomUUID();
  const solutionId = randomUUID();
  const selectedCase = { slug: "case-1", projectId };
  const selectedSolution = { slug: "solution-1", projectId };
  try {
    for (const sessionToken of [owner, other]) {
      const viewer = await client.user.create({
        data: {
          name: "Local test",
          sessions: {
            create: { sessionToken, expires: new Date(Date.now() + 3600000) },
          },
        },
      });
      ids.push(viewer.id);
    }
    await client.playgroundProject.create({
      data: {
        id: projectId,
        title: slug,
        category: "ARRAY",
        slug,
        userId: ids[0],
        isPublic: false,
        cases: {
          create: {
            id: caseId,
            slug: selectedCase.slug,
            title: "Case 1",
            args: {},
          },
        },
        solutions: {
          create: {
            id: solutionId,
            slug: selectedSolution.slug,
            title: "Solution 1",
            code: "return () => 1",
          },
        },
      },
    });
    for (const token of [owner, other, undefined]) {
      const status = token === owner ? 200 : 404;
      expect((await read("getBySlug", slug, token)).status()).toBe(status);
      expect((await read("getCaseBySlug", selectedCase, token)).status()).toBe(
        status,
      );
      expect(
        (await read("getSolutionBySlug", selectedSolution, token)).status(),
      ).toBe(status);
    }
    expect(await xml()).not.toContain(slug);
    await edit("update", { isPublic: true });
    expect(await xml()).toContain(slug);
    expect((await read("getBySlug", slug)).status()).toBe(200);
    expect(
      await (await read("getSolutionBySlug", selectedSolution)).text(),
    ).toContain("return () => 1");
    await edit("updateSolution", { solutionId, code: "return () => 2" });
    expect(
      await (await read("getSolutionBySlug", selectedSolution)).text(),
    ).toContain("return () => 2");
    await edit("updateCase", { caseId, title: "Second example" });
    expect(await (await read("getCaseBySlug", selectedCase)).text()).toContain(
      "Second example",
    );
    await edit("update", { slug: renamed });
    expect((await read("getBySlug", slug)).status()).toBe(404);
    expect((await read("getBySlug", renamed)).status()).toBe(200);
    expect(await xml()).not.toContain("/playground/" + slug);
    expect(await xml()).toContain("/playground/" + renamed);
    await edit("update", { isPublic: false });
    expect(await xml()).not.toContain(renamed);
    expect((await read("getBySlug", renamed)).status()).toBe(404);
    expect((await read("getSolutionBySlug", selectedSolution)).status()).toBe(
      404,
    );
    expect((await read("getCaseBySlug", selectedCase)).status()).toBe(404);
    expect((await read("getBySlug", renamed, owner)).status()).toBe(200);
  } finally {
    await client.playgroundProject.deleteMany({
      where: { id: projectId, userId: { in: ids } },
    });
    await client.user.deleteMany({ where: { id: { in: ids } } });
    await client.$disconnect();
  }
});
