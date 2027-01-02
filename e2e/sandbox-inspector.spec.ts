import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

for (const language of ["JavaScript", "Python"]) {
  test(
    language +
      " keyboard inspection reaches a fourth update without advancing the step",
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("http://localhost:3113/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await dismissCookieBannerIfVisible(page);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await button(language).press("Enter");
      await button("Plain text").press("Enter");
      await page
        .getByLabel("Source code", { exact: true })
        .fill(
          language === "JavaScript"
            ? "function search(start, end, low, high) {\n  return high\n}"
            : "def search(start, end, low, high):\n    return high",
        );
      await page.getByLabel(/Arguments · JSON/).fill("[0,9,2,6]");
      await button("Run").press("Enter");
      await expect(page.locator("output")).toHaveText("Result · 6", {
        timeout: 35000,
      });
      const replay = page.getByRole("region", { name: "Replay" });
      const live = replay.locator('[aria-live="polite"][aria-atomic="true"]');
      const slider = replay.getByRole("slider", { name: "Step" });
      const start = await slider.inputValue();
      const next = button("Next update");
      await next.press("Enter");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await expect(live).toContainText("4 / 4 · high · + 6");
      await expect(next).toBeFocused();
      await expect(next).toBeDisabled();
      await page.keyboard.press("Shift+Tab");
      await expect(button("Previous update")).toBeFocused();
      await page.keyboard.press("Space");
      await expect(live).toContainText("3 / 4 · low · + 2");
      await expect(slider).toHaveValue(start);
    },
  );
}
