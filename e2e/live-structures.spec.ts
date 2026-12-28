import { expect, type Page, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";

test.use({ reducedMotion: "reduce" });

for (const [slug, scene, entry] of [
  ["quick-sort", "sort", "quickSort"],
  ["invert-tree", "tree", "invert"],
  ["maze-bfs", "maze", "bfs"],
] as const) {
  test(
    "live " + scene + " uses the real runtime and can return to 2D",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(
        "/playground/studio-" +
          slug +
          "-v1/case-1/solution-1?view=code&demo=" +
          scene +
          "-v1&step=1",
      );
      await dismissCookieBannerIfVisible(page);
      await waitForPlaygroundMonacoEditor(page);
      await expect(
        page.locator(".monaco-editor .view-lines:visible").first(),
      ).toContainText(entry, { timeout: 30000 });
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(
        page.getByText("Matches this case", { exact: true }),
      ).toBeVisible({ timeout: 20000 });
      const toggle = page.getByRole("button", { name: "2D", exact: true });
      await expect(toggle).toBeVisible();
      await expect(page.locator("canvas[data-renderer]:visible")).toHaveCount(
        1,
        { timeout: 15000 },
      );
      await toggle.click();
      await expect(page.locator("canvas[data-renderer]:visible")).toHaveCount(
        0,
      );
      await page.getByRole("button", { name: "3D", exact: true }).click();
      await expect(page.locator("canvas[data-renderer]:visible")).toHaveCount(
        1,
      );
      expect(errors).toEqual([]);
    },
  );
}

async function openTreeEditor(page: Page) {
  await page.goto(
    "/playground/studio-invert-tree-v1/case-1/solution-1?view=code&demo=tree-v1&step=0",
  );
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const editor = page.locator(".monaco-editor .view-lines:visible").first();
  await expect(editor).toContainText("invert", { timeout: 30000 });
  const replace = async (text: string) => {
    await editor.locator(".view-line").first().click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(text);
  };
  const run = page.getByRole("button", { name: "Run", exact: true });
  return { run, replace };
}

test("Cancel discards late results and the next edit runs in a fresh worker", async ({
  page,
}) => {
  const { run, replace } = await openTreeEditor(page);
  await replace(
    "return function slow() { const start = performance.now(); while (performance.now() - start < 6000) {} return 99; }",
  );
  await run.click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(run).toBeEnabled();
  await replace("return function changed(root) { return root; }");
  await run.click();
  await expect(
    page.getByText("Differs on this case", { exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("99", { exact: true })).toHaveCount(0);
});

test("a runtime failure clears the previous match and a corrected run restores playback", async ({
  page,
}) => {
  const { run, replace } = await openTreeEditor(page);
  const match = page.getByText("Matches this case", { exact: true });
  const failure = page.getByText("Error: Missing branch", { exact: true });
  const surface = page.locator("canvas[data-renderer]:visible");
  await run.click();
  await expect(match).toBeVisible({ timeout: 15000 });
  await expect(surface).toHaveCount(1);

  await replace(
    'return function invert(root) { throw new Error("Missing branch"); }',
  );
  await run.click();
  await expect(failure).toBeVisible({ timeout: 15000 });
  await expect(match).toHaveCount(0);
  // An exception is itself a replayable frame. Preserve the input tree for inspection.
  await expect(surface).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Step back" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Step forward" }),
  ).toBeEnabled();

  await replace(
    "return function invert(root) { if (!root) return null; const left = root.left; root.left = invert(root.right); root.right = invert(left); return root; }",
  );
  await run.click();
  await expect(match).toBeVisible({ timeout: 15000 });
  await expect(failure).toHaveCount(0);
  await expect(surface).toHaveCount(1);
});
