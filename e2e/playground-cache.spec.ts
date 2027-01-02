import { expect, test } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomUUID } from "node:crypto";

import { PrismaClient } from "../src/server/db/generated/client";
import type { RouterInputs } from "../src/shared/api";
import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

const createViewer = () => ({ id: randomUUID(), token: randomUUID() });
type Viewer = ReturnType<typeof createViewer>;

function fixtureProject(prefix: string, label: string, viewer: Viewer) {
  const slug = prefix + "-" + label;
  return {
    id: randomUUID(),
    userId: viewer.id,
    title: slug,
    description: "Fixture description " + randomUUID(),
    slug,
    category: "ARRAY" as const,
    isPublic: false,
    cases: {
      create: {
        id: randomUUID(),
        slug: "case-1",
        title: "Case " + label,
        args: {},
      },
    },
    solutions: {
      create: {
        id: randomUUID(),
        slug: "solution-1",
        title: "Solution " + label,
        code: 'return () => "' + label + '"',
      },
    },
  };
}

type FixtureProject = ReturnType<typeof fixtureProject>;

function fixtureClient(baseURL?: string) {
  const database = URL.parse(process.env.DATABASE_URL ?? "");
  if (
    !baseURL ||
    !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(baseURL) ||
    !database ||
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.search ||
    database.hash ||
    !/^\/dstruct_(dev|test|public_reads)$/.test(database.pathname)
  ) {
    throw new Error(
      "Expected a disposable loopback dStruct database and a loopback app server",
    );
  }
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.href }),
  });
}

// Explicit opt-in only. Never mutate a preview deployment or a remote database.
test("published catalog tracks edits and revocation without sharing private data", async ({
  request,
  browser,
  page: sharedPage,
  baseURL,
}) => {
  test.skip(
    process.env.PLAYGROUND_CACHE_FIXTURE !== "true",
    "Needs a disposable local database",
  );
  test.setTimeout(120_000);
  const client = fixtureClient(baseURL);
  const owner = createViewer();
  const other = createViewer();
  const prefix = "fixture-" + randomUUID();
  const target = fixtureProject(prefix, "target", owner);
  const control = fixtureProject(prefix, "control", owner);
  const personal = fixtureProject(prefix, "personal", other);
  const fixtures = [target, control, personal];
  const viewers = [owner, other, undefined];
  // Explicitly clear any cookie accumulated by the request context on anonymous reads.
  const headers = (viewer?: Viewer) => ({
    cookie: viewer ? "next-auth.session-token=" + viewer.token : "",
  });

  async function read<Name extends keyof RouterInputs["project"]>(
    name: Name,
    input: RouterInputs["project"][Name],
    viewer?: Viewer,
    status = 200,
  ) {
    const response = await request.get("/api/trpc/project." + name, {
      params:
        input === undefined ? {} : { input: JSON.stringify({ json: input }) },
      headers: headers(viewer),
      maxRedirects: 0,
    });
    expect(
      response.status(),
      name +
        " " +
        (viewer === owner ? "owner" : viewer ? "other" : "anonymous"),
    ).toBe(status);
    if (status === 404) {
      expect((await response.json()).error.json.data.code).toBe("NOT_FOUND");
      return;
    }
    return (await response.json()).result.data.json;
  }

  async function edit<Name extends "update" | "updateSolution" | "updateCase">(
    project: FixtureProject,
    name: Name,
    data: Omit<RouterInputs["project"][Name], "projectId">,
  ) {
    const response = await request.post("/api/trpc/project." + name, {
      data: { json: { projectId: project.id, ...data } },
      headers: headers(owner),
      maxRedirects: 0,
    });
    expect(response.status(), name).toBe(200);
  }

  async function sitemap() {
    const response = await request.get("/sitemap.xml", {
      headers: headers(),
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);
    return response.text();
  }

  async function verifyLists(published: FixtureProject[]) {
    const ids = (rows: { id: string }[]) => rows.map(({ id }) => id).sort();
    const fixtureIds = new Set<string>(ids(fixtures));
    for (const viewer of viewers) {
      const owned = fixtures.filter((item) => item.userId === viewer?.id);
      const visible = fixtures.filter(
        (item) => published.includes(item) || owned.includes(item),
      );
      for (const procedure of ["allBrief", "all"] as const) {
        const rows: { id: string }[] = await read(procedure, undefined, viewer);
        expect(ids(rows.filter((row) => fixtureIds.has(row.id)))).toEqual(
          ids(visible),
        );
      }
      const privateRows: { id: string }[] = await read(
        "allFiltered",
        { isPublic: false },
        viewer,
      );
      expect(ids(privateRows)).toEqual(
        ids(owned.filter((item) => !published.includes(item))),
      );
      for (const showOnlyMine of [false, true]) {
        const expected = showOnlyMine && viewer ? owned : visible;
        const result = await read(
          "browseProjects",
          { search: prefix, showOnlyMine },
          viewer,
        );
        expect(ids(result.projects)).toEqual(ids(expected));
        expect(result.total).toBe(expected.length);
        expect(result.hasMore).toBe(false);
      }
    }
  }

  async function verifyAccess(
    project: FixtureProject,
    slug: string,
    published: boolean,
    caseSlug = "case-1",
    solutionSlug = "solution-1",
  ) {
    for (const viewer of viewers) {
      const status = published || viewer?.id === project.userId ? 200 : 404;
      const parent = await read("getBySlug", slug, viewer, status);
      const testCase = await read(
        "getCaseBySlug",
        { projectId: project.id, slug: caseSlug },
        viewer,
        status,
      );
      const solution = await read(
        "getSolutionBySlug",
        { projectId: project.id, slug: solutionSlug },
        viewer,
        status,
      );
      if (status === 200) {
        expect(parent).toMatchObject({ id: project.id, slug });
        expect(testCase.id).toBe(project.cases.create.id);
        expect(solution.id).toBe(project.solutions.create.id);
      }
    }
  }

  const controlCase = { projectId: control.id, slug: "case-1" };
  const controlSolution = { projectId: control.id, slug: "solution-1" };
  const changedTitle = control.title + "-direct";
  const changedCode = "return () => 99";
  const changedCase = "Direct edit";

  async function verifyHydration(path: string, published: boolean) {
    // Keep the requested route even after revocation. A canonical redirect
    // would otherwise skip the server's initial project and child payload.
    for (const viewer of viewers) {
      const response = await request.get(
        "/playground/" + path + "?view=browse",
        {
          headers: headers(viewer),
          maxRedirects: 0,
        },
      );
      expect(response.status()).toBe(200);
      const html = await response.text();
      const visible = published || viewer === owner;
      const metadata = html.match(/<meta\b[^>]*>/gi) ?? [];
      expect(
        metadata.some((tag) => tag.includes(target.description)),
        "SEO description",
      ).toBe(visible);
      expect(html.includes(target.id), "initial project").toBe(visible);
      expect(html.includes(target.cases.create.id), "initial test case").toBe(
        visible,
      );
      expect(
        html.includes(target.solutions.create.id),
        "initial solution",
      ).toBe(visible);
      expect(html.includes(personal.id), "private list item").toBe(
        viewer === other,
      );
    }
  }

  async function verifyControl(expectedTitle: string) {
    for (const viewer of [other, undefined]) {
      const parent = await read("getBySlug", control.slug, viewer);
      expect(parent.title).toBe(expectedTitle);
      expect(parent.cases).toMatchObject([
        { title: control.cases.create.title },
      ]);
      const testCase = await read("getCaseBySlug", controlCase, viewer);
      const solution = await read("getSolutionBySlug", controlSolution, viewer);
      expect(testCase.title).toBe(control.cases.create.title);
      expect(solution.code).toBe(control.solutions.create.code);
    }
  }

  try {
    for (const viewer of [owner, other]) {
      await client.user.create({
        data: {
          id: viewer.id,
          name: "Local test",
          sessions: {
            create: {
              sessionToken: viewer.token,
              expires: new Date(Date.now() + 3600000),
            },
          },
        },
      });
    }
    for (const data of fixtures)
      await client.playgroundProject.create({ data });

    await test.step("private details and lists remain scoped to each account", async () => {
      await verifyAccess(target, target.slug, false);
      await verifyAccess(personal, personal.slug, false);
      await verifyLists([]);
      expect(await sitemap()).not.toContain(prefix);
    });

    await test.step("publication updates personal lists, public details and sitemap", async () => {
      await edit(control, "update", { isPublic: true });
      await edit(target, "update", { isPublic: true });
      await verifyAccess(target, target.slug, true);
      await verifyLists([control, target]);
      const xml = await sitemap();
      expect(xml).toContain(target.slug);
      expect(xml).toContain(control.slug);
      expect(xml).not.toContain(personal.slug);
    });

    await test.step("non-owners reuse anonymous entries while owners see live edits", async () => {
      // Warm only anonymous reads. Bypass mutation invalidation for one synthetic
      // project to distinguish cache hits from equivalent fresh database results.
      await read("getBySlug", control.slug);
      await read("getCaseBySlug", controlCase);
      await read("getSolutionBySlug", controlSolution);
      await client.playgroundProject.update({
        where: { id: control.id, userId: owner.id },
        data: {
          title: changedTitle,
          cases: {
            update: {
              where: { id: control.cases.create.id },
              data: { title: changedCase },
            },
          },
          solutions: {
            update: {
              where: { id: control.solutions.create.id },
              data: { code: changedCode },
            },
          },
        },
      });
      expect((await read("getBySlug", control.slug, owner)).title).toBe(
        changedTitle,
      );
      expect((await read("getCaseBySlug", controlCase, owner)).title).toBe(
        changedCase,
      );
      expect(
        (await read("getSolutionBySlug", controlSolution, owner)).code,
      ).toBe(changedCode);
      for (const viewer of viewers) {
        const expected = viewer === owner ? changedTitle : control.title;
        const brief: { id: string; title: string }[] = await read(
          "allBrief",
          undefined,
          viewer,
        );
        expect(brief.find((item) => item.id === control.id)?.title).toBe(
          expected,
        );
        const browse = await read(
          "browseProjects",
          { search: control.title },
          viewer,
        );
        expect(browse.projects).toMatchObject([
          { id: control.id, title: expected },
        ]);
      }
      await verifyControl(control.title);
    });

    const editor = sharedPage
      .locator(".monaco-editor .view-lines:visible")
      .first();
    await test.step("a guest draft follows the viewer on a shared browser", async () => {
      await sharedPage.goto(
        "/playground/" + target.slug + "/case-1/solution-1?view=code",
      );
      await dismissCookieBannerIfVisible(sharedPage);
      await expect(editor).toContainText("target", { timeout: 20000 });
      await editor.locator(".view-line").first().click();
      await sharedPage.keyboard.press("ControlOrMeta+Home");
      await sharedPage.keyboard.insertText("/*guest-only*/");
      await expect(editor).toContainText("guest-only");
      const context = sharedPage.context();
      await context.addCookies([
        {
          name: "next-auth.session-token",
          value: other.token,
          url: new URL("/", baseURL).href,
        },
      ]);
      await sharedPage.goto("/playground?view=code");
      await expect(editor).toContainText("target", { timeout: 20000 });
      await expect(editor).not.toContainText("guest-only");
      await context.clearCookies({ name: "next-auth.session-token" });
      await sharedPage.goto("/playground?view=code");
      await expect(editor).toContainText("guest-only", { timeout: 20000 });
    });
    const caseSlug = "case-2";
    const solutionSlug = "solution-2";
    await test.step("child edits expire the affected summaries and child routes", async () => {
      await edit(target, "updateSolution", {
        solutionId: target.solutions.create.id,
        code: "return () => 2",
        slug: solutionSlug,
        title: "Updated solution",
      });
      for (const viewer of [other, undefined]) {
        await read(
          "getSolutionBySlug",
          { projectId: target.id, slug: "solution-1" },
          viewer,
          404,
        );
        const solution = await read(
          "getSolutionBySlug",
          { projectId: target.id, slug: solutionSlug },
          viewer,
        );
        expect(solution.code).toBe("return () => 2");
        const parent = await read("getBySlug", target.slug, viewer);
        expect(parent.solutions).toMatchObject([
          { slug: solutionSlug, title: "Updated solution" },
        ]);
      }
      await edit(target, "updateCase", {
        caseId: target.cases.create.id,
        title: "Updated case",
        slug: caseSlug,
      });
      for (const viewer of [other, undefined]) {
        await read(
          "getCaseBySlug",
          { projectId: target.id, slug: "case-1" },
          viewer,
          404,
        );
        const testCase = await read(
          "getCaseBySlug",
          { projectId: target.id, slug: caseSlug },
          viewer,
        );
        expect(testCase.title).toBe("Updated case");
        const parent = await read("getBySlug", target.slug, viewer);
        expect(parent.cases).toMatchObject([
          { slug: caseSlug, title: "Updated case" },
        ]);
      }
      await verifyControl(control.title);
    });

    await test.step("a new source revision supersedes a stale guest draft", async () => {
      await sharedPage.goto(
        "/playground/" +
          target.slug +
          "/" +
          caseSlug +
          "/" +
          solutionSlug +
          "?view=code",
      );
      await expect(editor).toContainText(/return\s*\(\)\s*=>\s*2/, {
        timeout: 20000,
      });
      await expect(editor).not.toContainText("guest-only");
    });

    const renamed = "renamed-" + target.slug;
    const renamedPath = [renamed, caseSlug, solutionSlug].join("/");
    await test.step("renaming removes the old URL and preserves unrelated details", async () => {
      await edit(target, "update", { slug: renamed });
      for (const viewer of viewers)
        await read("getBySlug", target.slug, viewer, 404);
      await verifyAccess(target, renamed, true, caseSlug, solutionSlug);
      await verifyHydration(renamedPath, true);
      const xml = await sitemap();
      expect(xml).not.toContain("/playground/" + target.slug);
      expect(xml).toContain("/playground/" + renamed);
      await verifyControl(changedTitle);
    });

    await test.step("revocation immediately hides warmed project and child records", async () => {
      await edit(target, "update", { isPublic: false });
      expect(await sitemap()).not.toContain(renamed);
      await verifyAccess(target, renamed, false, caseSlug, solutionSlug);
      await verifyHydration(renamedPath, false);
      // A bookmark from before revocation must be rechecked against today's session.
      for (const viewer of viewers) {
        const page = await browser.newPage({
          baseURL,
          viewport: { width: 390, height: 844 },
        });
        try {
          const url = new URL("/", baseURL).href;
          await page.context().addCookies([
            {
              name: "dstruct-last-playground-path",
              value: encodeURIComponent("/playground/" + renamedPath),
              url,
            },
            ...(viewer
              ? [
                  {
                    name: "next-auth.session-token",
                    value: viewer.token,
                    url,
                  },
                ]
              : []),
          ]);
          await page.goto("/playground?view=code");
          const expected =
            viewer === owner
              ? renamedPath
              : "studio-invert-tree-v1/case-1/solution-1";
          await expect(page).toHaveURL(
            (destination) =>
              destination.pathname === "/playground/" + expected &&
              destination.searchParams.get("view") === "code",
          );
          const editor = page
            .locator(".monaco-editor .view-lines:visible")
            .first();
          await expect(editor).toContainText(
            viewer === owner ? /return\s*\(\)\s*=>\s*2/ : "invert",
            { timeout: 20000 },
          );
          if (viewer !== owner)
            await expect(page.locator("body")).not.toContainText(target.title);
          if (viewer === other) {
            await test.step("the signed-in fallback runs the edited example and returns to code", async () => {
              await dismissCookieBannerIfVisible(page);
              await editor.locator(".view-line").first().click();
              await page.keyboard.press("ControlOrMeta+Home");
              await page.keyboard.insertText("/*signed-in*/");
              await expect(editor).toContainText("signed-in");
              await page
                .getByRole("button", { name: "Run", exact: true })
                .click();
              await page.getByRole("button", { name: "Expand output" }).click();
              await expect(
                page.getByText("Matches this case", { exact: true }),
              ).toBeVisible({ timeout: 20000 });
              await page
                .getByRole("tab", { name: "Code", exact: true })
                .click();
              await expect(editor).toContainText("signed-in");
            });
          }
        } finally {
          await page.close();
        }
      }
      await verifyLists([control]);
      await verifyControl(changedTitle);
    });

    await test.step("bulk deletion removes both public and private entries for just the owner", async () => {
      const response = await request.post("/api/trpc/project.deleteAll", {
        data: { json: null },
        headers: headers(owner),
        maxRedirects: 0,
      });
      expect(response.status()).toBe(200);
      expect((await response.json()).result.data.json.count).toBe(2);
      await read("getBySlug", control.slug, undefined, 404);
      await read("getSolutionBySlug", controlSolution, other, 404);
      await read("getBySlug", renamed, owner, 404);
      await verifyAccess(personal, personal.slug, false);
      expect(await sitemap()).not.toContain(prefix);
    });
  } finally {
    try {
      // Revoke any partially completed publication before removing the fixtures.
      for (const project of [target, control]) {
        const published = await client.playgroundProject.findFirst({
          where: { id: project.id, userId: owner.id, isPublic: true },
          select: { id: true },
        });
        if (published) await edit(project, "update", { isPublic: false });
      }
    } finally {
      try {
        const ids = [owner.id, other.id];
        await client.$transaction([
          client.playgroundProject.deleteMany({
            where: {
              id: { in: fixtures.map((item) => item.id) },
              userId: { in: ids },
            },
          }),
          client.user.deleteMany({ where: { id: { in: ids } } }),
        ]);
      } finally {
        await client.$disconnect();
      }
    }
  }
});
