import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");
for (const language of ["javascript", "python"] as const) {
  test(
    "Escape predicts a cell before running a " + language + " conditional",
    async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("http://localhost:3113/playground?view=pip");
      await dismissCookieBannerIfVisible(page);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await waitForPlaygroundMonacoEditor(page);
      await page
        .getByRole("combobox", { name: "Language", exact: true })
        .selectOption(language);
      if (await button("2D").isVisible()) await button("2D").click();
      const run = button("Run code");
      const editor = page.getByTestId("pip-editor");
      const status = page
        .getByRole("region", { name: "Pip replay" })
        .getByRole("status");
      await expect(editor.locator(".view-lines:visible")).toContainText(
        /return\s+\[0\]/,
      );
      await expect(run).toBeInViewport({ ratio: 1 });
      await button("Show first move").press("Enter");
      await expect(button("Apply edit")).toBeEnabled();
      await button("Apply edit").press("Enter");
      await expect(editor.locator(".view-lines:visible")).toContainText(
        /return\s+\[0,\s*1\]/,
      );
      await run.press("Enter");
      await expect(status).toContainText("Your route · 0 → 1", {
        timeout: 55000,
      });
      await button("See hint").press("Enter");
      await expect(page.getByText("Hint", { exact: true })).toBeFocused();
      await expect(button("Suggested move to cell 1")).toHaveCount(1);
      await expect(page.getByText(/Example · Cell 1/)).toContainText(
        "grid[0][1]",
      );
      await expect(page.getByText(/0 means open/)).toHaveCount(0);
      await page.keyboard.press("Tab");
      await expect(button("Open")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByText(/0 means open/)).toContainText(
        language === "python" ? "path.append(1)" : "path.push(1)",
      );
      await expect(status).not.toContainText("Read ·");
      await expect(editor).toContainText(/return\s+\[0,\s*1\]/);
      await expect(button("Back to code")).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Tab");
      await expect(button("Blocked")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(button("Back to code")).toBeFocused();
      await page.setViewportSize({ width: 800, height: 360 });
      await expect(
        page.getByText("How can Pip tell if the next cell is open?"),
      ).toBeInViewport({ ratio: 0.99 });
      await expect(button("Back to code")).toBeInViewport({ ratio: 0.99 });
      await button("Back to code").press("Enter");
      await expect(editor.locator(".monaco-editor.focused")).toBeVisible();
      await expect(button("Open")).toHaveCount(0);
      await expect(button("Suggested move to cell 1")).toHaveCount(0);
      await page.keyboard.insertText("2");
      await expect(editor.locator(".view-lines:visible")).toContainText(
        /return\s+\[0,\s*12\]/,
      );
      await pasteMonacoSource(
        page,
        language === "python"
          ? "def escape_maze(grid):\n    path = [0]\n    if grid[0][1] == 0:\n        path.append(1)\n    return path"
          : "function escapeMaze(grid) {\n  const path = [0];\n  if (grid[0][1] === 0) path.push(1);\n  return path;\n}",
      );
      await expect(editor.locator(".view-lines:visible")).toContainText(
        /return\s+path/,
      );
      await expect(status).toHaveCount(0);
      await run.press("Enter");
      await expect(status).toContainText("Your route · 0 → 1", {
        timeout: 55000,
      });
      await page.getByLabel("Route position").press("Home");
      await expect(status).toContainText("Read · cell 1 · line 3");
      await expect(page.getByText("MAZE · 0/8")).toBeVisible();
    },
  );
}
