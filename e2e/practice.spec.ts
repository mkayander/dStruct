import { expect, type Page, test } from "@playwright/test";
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
    await servePython(page);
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

async function servePython(page: Page) {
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
}

test.describe("phone playground", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("Python runs on the device and output opens above the tab bar", async ({
    page,
  }) => {
    test.setTimeout(80000);
    await servePython(page);
    await page.goto(
      "/playground/practice-v1-two-sum/case-1/solution-1?view=code&language=python",
    );
    await dismissCookieBannerIfVisible(page);
    await waitForPlaygroundMonacoEditor(page);
    await expect(
      page.locator("#code-view .monaco-editor .view-lines").first(),
    ).toContainText("def run", { timeout: 25000 });
    await page.getByRole("button", { name: "Run", exact: true }).tap();
    const results = page.locator("#results-view");
    await expect(
      page.getByRole("tab", { name: "Results", exact: true }),
    ).toHaveAttribute("aria-selected", "true", { timeout: 25000 });
    await results.getByRole("button", { name: "Expand output" }).tap();
    await expect(
      results.getByText("Matches this case", { exact: true }),
    ).toBeInViewport();
    await expect(
      page.getByRole("tab", { name: "Code", exact: true }),
    ).toBeInViewport({ ratio: 0.99 });
  });
});

test.describe("mobile comparison", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  for (const language of ["javascript", "python"]) {
    test(
      "keeps the first difference readable after collapsing the " +
        language +
        " output",
      async ({ page }) => {
        test.setTimeout(80000);
        await servePython(page);
        await page.goto(
          "/playground/studio-skip-root-v1/case-1/solution-1?view=code&demo=debug&language=" +
            language,
        );
        await dismissCookieBannerIfVisible(page);
        await waitForPlaygroundMonacoEditor(page);
        await expect(
          page.locator("#code-view .monaco-editor .view-lines").first(),
        ).toContainText(
          language === "python" ? "def mirror" : "function mirror",
          { timeout: 25000 },
        );
        await page.getByRole("button", { name: "Run", exact: true }).tap();
        const results = page.locator("#results-view");
        const summary = results
          .getByRole("status")
          .filter({ hasText: "First difference at index 1" });
        await expect(summary).toBeInViewport({ ratio: 0.99, timeout: 25000 });
        await expect(summary).toContainText("Expected 3");
        await expect(summary).toContainText("Returned 2");
        await results.getByRole("button", { name: "Expand output" }).tap();
        await expect(
          results.getByText("Differs on this case", { exact: true }),
        ).toBeInViewport();
        await expect(
          results.getByText("[1,3,2,7,6,5,4]", { exact: true }),
        ).toBeVisible();
        await results.getByRole("button", { name: "Collapse output" }).tap();
        await expect(summary).toBeInViewport({ ratio: 0.99 });
        await expect(
          page.getByRole("tab", { name: "Code", exact: true }),
        ).toBeInViewport({ ratio: 0.99 });
      },
    );
  }
});
