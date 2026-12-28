import { expect, test } from "@playwright/test";
import path from "node:path";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";

for (const [slug, language, entry] of [
  ["reverse-linked-list", "javascript", "function reverse"],
  ["two-sum", "python", "def run"],
  ["shortest-path-in-binary-matrix", "javascript", "function shortest"],
  ["invert-binary-tree", "python", "def run"],
] as const) {
  test("checked " + slug + " in " + language, async ({ page }) => {
    test.setTimeout(80000);
    // Keep the worker, interpreter and harness real while removing CDN variability.
    await page
      .context()
      .route("https://cdn.jsdelivr.net/pyodide/v*/full/*", async (route) => {
        const file = path.basename(new URL(route.request().url()).pathname);
        if (
          ![
            "pyodide.asm.wasm",
            "pyodide.asm.js",
            "python_stdlib.zip",
            "pyodide-lock.json",
          ].includes(file)
        )
          return route.abort();
        await route.fulfill({
          path: path.resolve("node_modules/pyodide", file),
          headers: { "access-control-allow-origin": "*" },
        });
      });
    await page.goto(
      "/playground/practice-v1-" +
        slug +
        "/case-1/solution-1?view=code&language=" +
        language,
    );
    await dismissCookieBannerIfVisible(page);
    await waitForPlaygroundMonacoEditor(page);
    await expect(
      page.locator(".monaco-editor .view-lines:visible").first(),
    ).toContainText(entry, { timeout: 25000 });
    await page
      .getByRole("button", { name: "Run", exact: true })
      .click({ timeout: 20000 });
    await expect(
      page.getByText("Matches this case", { exact: true }),
    ).toBeVisible({ timeout: 25000 });
  });
}
test("practice links stay on Home and point at the reviewed editions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await page.getByText("10 practice problems", { exact: false }).click();
  await expect(page.locator('details a[href*="practice-v1-"]')).toHaveCount(10);
  await expect(
    page.getByRole("link", { name: /Reverse Linked List II/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
