/**
 * Optional, local-only smoke test. Use a seeded development server and its
 * disposable Postgres database. No OAuth, real accounts or browser profiles.
 */
import { chromium, expect } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomUUID } from "node:crypto";

import { PrismaClient } from "#/server/db/generated/client";

const connectionString = process.env.DSTRUCT_BROWSER_TEST_DATABASE_URL;
if (!connectionString)
  throw new Error("Missing DSTRUCT_BROWSER_TEST_DATABASE_URL");
const database = URL.parse(connectionString);
const app = URL.parse(
  process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
);
const local = (url: URL) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
if (
  !database ||
  !app ||
  !local(database) ||
  !["postgres:", "postgresql:"].includes(database.protocol) ||
  !/^\/dstruct_(dev|test)$/.test(database.pathname) ||
  database.search ||
  database.hash ||
  !local(app) ||
  app.protocol !== "http:" ||
  app.username ||
  app.password
) {
  throw new Error(
    "This smoke test requires a loopback HTTP app and a local dstruct_dev or dstruct_test database without URL options",
  );
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const owners = ["Alpha", "Beta"].map((name) => ({
  id: randomUUID(),
  name,
  token: randomUUID(),
  title: `Example ${name} ${randomUUID()}`,
}));
const browser = await chromium.launch();
try {
  for (const owner of owners) {
    await db.user.create({
      data: {
        id: owner.id,
        name: owner.name,
        email: `${owner.id}@example.invalid`,
        sessions: {
          create: {
            sessionToken: owner.token,
            expires: new Date(Date.now() + 15 * 60 * 1000),
          },
        },
        projects: {
          create: {
            title: owner.title,
            slug: `example-${owner.id}`,
            category: "ARRAY",
            isPublic: false,
          },
        },
      },
    });
  }
  for (const owner of owners) {
    const page = await browser.newPage({
      baseURL: app.origin,
      viewport: { width: 1440, height: 900 },
    });
    await page.context().addCookies([
      {
        url: app.origin,
        name: "next-auth.session-token",
        value: owner.token,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const session = await page.request.get("/api/auth/session");
    if (!session.ok() || (await session.json()).user?.id !== owner.id) {
      throw new Error("The running development app must use the test database");
    }
    await page.goto("/playground/invert-binary-tree/case-1/solution-2");
    await page
      .getByTestId("app-bar")
      .getByRole("button", { name: "Project Browser" })
      .click();
    await page.getByRole("button", { name: "Advanced filters" }).click();
    await page.getByRole("checkbox", { name: "Show only my projects" }).check();
    await page.waitForURL(
      (url) =>
        url.searchParams.get("mine") === "true" &&
        url.searchParams.get("view") === "browse",
    );
    await page.getByRole("button", { name: "Close filters" }).click();
    const verifyOwner = async () => {
      await expect(
        page.getByRole("button", { name: `Select project ${owner.title}` }),
      ).toBeVisible({ timeout: 20000 });
      await expect(
        page.getByRole("button", { name: /^Select project /i }),
      ).toHaveCount(1);
    };
    await verifyOwner();
    await page.reload();
    await verifyOwner();
    await page.close();
  }
  console.log(
    "Both synthetic owners saw only their own project before and after reload.",
  );
} finally {
  try {
    const ownerIds = owners.map((owner) => owner.id);
    await db.$transaction([
      db.playgroundProject.deleteMany({
        where: {
          slug: { in: ownerIds.map((id) => `example-${id}`) },
          userId: { in: ownerIds },
        },
      }),
      db.user.deleteMany({ where: { id: { in: ownerIds } } }),
    ]);
    expect(
      await db.session.count({ where: { userId: { in: ownerIds } } }),
    ).toBe(0);
  } finally {
    await Promise.all([db.$disconnect(), browser.close()]);
  }
}
