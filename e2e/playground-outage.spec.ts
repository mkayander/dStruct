import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";
import { INVERT_BINARY_TREE_CANONICAL_PATH } from "./helpers/playgroundRoute";

const testURL = process.env.PLAYWRIGHT_BASE_URL;
test.skip(
  process.env.PLAYGROUND_OUTAGE !== "true" ||
    !testURL ||
    !["localhost", "127.0.0.1"].includes(new URL(testURL).hostname),
  "Requires an isolated app server pointed at an unavailable local Postgres.",
);

test("outage only offers bundled exercises, including through the problem list and localized deep links", async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  const list = await request.get("/api/trpc/project.allBrief");
  expect(list.ok()).toBe(true);
  const rows = (await list.json()).result.data.json;
  expect(rows).toHaveLength(50);
  const ids = rows.map((project: { id: string }) => project.id);
  expect(new Set(ids).size).toBe(50);
  expect(ids.slice(0, 2)).toEqual([
    "offline:v1:invert-binary-tree",
    "offline:v1:two-sum",
  ]);
  expect(ids).toContain("offline:v2:house-robber");
  for (const row of rows) {
    expect(row.id).toMatch(/^offline:v[12]:/);
    expect(row.author).toBeNull();
    expect(row).not.toHaveProperty("userId");
    expect(row).not.toHaveProperty("code");
  }
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).not.toContain("/playground/");
  for (const path of [
    "/playground/invert-binary-tree",
    INVERT_BINARY_TREE_CANONICAL_PATH,
    "/de" + INVERT_BINARY_TREE_CANONICAL_PATH,
  ]) {
    await page.goto(path);
    await dismissCookieBannerIfVisible(page);
    await expect(page).toHaveURL((url) =>
      url.pathname.endsWith(INVERT_BINARY_TREE_CANONICAL_PATH),
    );
    await expect(
      page.getByRole("status").filter({ hasText: /sample problem/ }),
    ).toBeVisible();
    await expect(
      page.getByText("Invert Binary Tree", { exact: true }).first(),
    ).toBeVisible();
    await waitForPlaygroundMonacoEditor(page);
    await expect(page.locator("body")).not.toContainText(
      /Application error:|server-side exception/i,
    );
  }
  await page.goto("/playground/two-sum/case-1/solution-1");
  await waitForPlaygroundMonacoEditor(page);
  await expect(
    page.locator(".monaco-editor .view-lines:visible").first(),
  ).toContainText("pair");
  await page.getByRole("button", { name: /^Run$/i }).click();
  await expect(
    page
      .locator("pre:visible")
      .filter({ hasText: /\[\s*1,\s*2\s*\]/ })
      .first(),
  ).toBeVisible({ timeout: 15000 });
  await page.goto("/de/playground/house-robber");
  await expect(page).toHaveURL(
    /\/de\/playground\/house-robber\/case-1\/solution-1/,
  );
  await waitForPlaygroundMonacoEditor(page);
  await expect(
    page.locator(".monaco-editor .view-lines:visible").first(),
  ).toContainText("amounts");
  await page.goto("/playground/house-robber/case-1/solution-1");
  await waitForPlaygroundMonacoEditor(page);
  await expect(
    page.locator(".monaco-editor .view-lines:visible").first(),
  ).toContainText("amounts");
  await page.getByRole("button", { name: /^Run$/i }).click();
  await expect(
    page.locator("pre:visible").filter({ hasText: /^21$/ }).first(),
  ).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});
