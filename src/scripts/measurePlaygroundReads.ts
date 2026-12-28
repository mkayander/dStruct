/** Run against a quiet, local production build with pg_stat_statements enabled. */
import { chromium, expect } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "#/server/db/generated/client";
import { LAST_PLAYGROUND_PATH_COOKIE } from "#/shared/lib/playgroundLastPathCookie";

const database = new URL(process.env.DATABASE_URL ?? "");
const origin = new URL(
  process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
);
if (
  ![database, origin].every((url) =>
    ["localhost", "127.0.0.1"].includes(url.hostname),
  ) ||
  database.search ||
  !["postgres:", "postgresql:"].includes(database.protocol) ||
  origin.protocol !== "http:"
) {
  throw new Error("Use a local PostgreSQL fixture and local HTTP server.");
}
const client = new PrismaClient({
  adapter: new PrismaPg({ connectionString: database.href }),
});
const canonical = "/playground/invert-binary-tree/case-1/solution-1";
const strict = process.argv.includes("--assert-warm");
const results: {
  route: string;
  selects: number;
  milliseconds: number;
  bytes: number;
}[] = [];

async function count() {
  const [row] = await client.$queryRaw<{ total: bigint }[]>`
    SELECT coalesce(sum(calls),0)::bigint AS total
    FROM pg_stat_statements
    WHERE dbid = (SELECT oid FROM pg_database WHERE datname=current_database())
      AND query ~* '^\\s*SELECT'
      AND query ~ '"(PlaygroundProject|PlaygroundTestCase|PlaygroundSolution|User|Session|LeetCodeUser|Account|Problem|VerificationToken)"'
  `;
  if (!row) throw new Error("No database counter");
  return Number(row.total);
}

async function measure(route: string, path: string, restore = false) {
  const before = await count();
  const start = performance.now();
  const response = await fetch(new URL(path, origin), {
    redirect: "manual",
    headers: restore
      ? {
          cookie: `${LAST_PLAYGROUND_PATH_COOKIE}=${encodeURIComponent(canonical)}`,
        }
      : {},
  });
  const body = await response.text();
  const milliseconds = Math.round(performance.now() - start);
  const selects = (await count()) - before;
  results.push({
    route,
    selects,
    milliseconds,
    bytes: Buffer.byteLength(body),
  });
  expect(response.status).toBeLessThan(400);
  if (path === "/sitemap.xml") {
    expect(body).toContain("<urlset");
    expect(body).toContain("/playground/invert-binary-tree</loc>");
    expect(body).toContain("</urlset>");
  }
  if (path === canonical) {
    expect(body).toContain("Invert Binary Tree");
    expect(body).not.toContain("Application error:");
    if (strict) expect(selects).toBeLessThanOrEqual(9);
  }
  if (strict && route.includes("warm")) expect(selects).toBe(0);
}

try {
  await measure("initial", canonical);
  await measure("canonical warm", canonical);
  await measure("canonical warm repeat", canonical);
  await measure("short", "/playground/invert-binary-tree");
  await measure("restore", "/playground", true);
  await measure("unknown", "/playground/unknown-test-project");
  await measure("localized", "/de" + canonical);
  await measure("list", "/api/trpc/project.allBrief");
  await measure("list warm", "/api/trpc/project.allBrief");
  await measure("sitemap", "/sitemap.xml");
  await measure("sitemap warm", "/sitemap.xml");
  await measure("sitemap warm repeat", "/sitemap.xml");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL: origin.origin });
    const before = await count();
    const start = performance.now();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.name));
    await page.goto(canonical, { waitUntil: "domcontentloaded" });
    const milliseconds = Math.round(performance.now() - start);
    // Keep the historical six-second browser measurement window.
    await page.waitForTimeout(6000);
    const selects = (await count()) - before;
    const bytes = await page.evaluate(() =>
      [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ].reduce(
        (sum, entry) => sum + (entry as PerformanceResourceTiming).transferSize,
        0,
      ),
    );
    results.push({
      route: "browser warm (DOM + 6s)",
      selects,
      milliseconds,
      bytes,
    });
    await expect(
      page.getByTestId("playground-monaco-editor").first(),
    ).toBeVisible({ timeout: 30000 });
    await expect(page.locator("body")).not.toContainText(
      /Application error:|server-side exception/i,
    );
    expect(errors).toEqual([]);
    if (strict) expect(selects).toBe(0);
  } finally {
    await browser.close();
  }
} finally {
  console.table(results);
  await client.$disconnect();
}
