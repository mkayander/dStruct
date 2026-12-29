import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

for (const language of ["JavaScript", "Python"]) {
  test(
    language + " keeps a hundred recursive frames navigable on a small phone",
    async ({ page }) => {
      const js = language === "JavaScript";
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const slider = page.getByRole("slider", { name: "Step" });
      const stack = page.getByRole("list", { name: "Call stack" });
      const frames = stack.getByRole("button");
      const result = page.locator("output");
      const seek = async (target: number) => {
        await slider.evaluate((node, value) => {
          if (!(node instanceof HTMLInputElement))
            throw Error("Missing step slider");
          node.value = String(value);
          node.dispatchEvent(new Event("input", { bubbles: true }));
        }, target);
      };
      await page.setViewportSize({ width: 320, height: 640 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("http://localhost:3113/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await dismissCookieBannerIfVisible(page);
      await button(language).click();
      await button("Plain text").click();
      await page
        .getByLabel("Source code", { exact: true })
        .fill(
          js
            ? "function nest(n) { return n ? nest(n-1) + 1 : 0 }"
            : "def nest(n):\n    return nest(n-1) + 1 if n else 0",
        );
      await page.getByLabel(/Arguments · JSON/).fill("[99]");
      await button("Run").click();
      await expect(result).toContainText("Result · 99", { timeout: 35000 });
      // Python records module initialization before entering the first function.
      await seek(js ? 99 : 102);
      await expect(
        page.getByText("Call stack · 100", { exact: true }),
      ).toBeVisible();
      await expect(frames).toHaveCount(3);
      await expect(frames.first()).toContainText("nest(n=0)");
      await frames.nth(1).click();
      await expect(button("Pin n")).toContainText("1");
      await page.getByRole("button", { name: /Other callers/ }).click();
      await expect(frames.first()).toContainText("nest(n=3)");
      await button("Current call").click();
      await expect(frames.first()).toHaveAttribute("aria-pressed", "true");
      await page.getByText("Stepping options", { exact: true }).click();
      await button("Step out").click();
      await expect(frames.first()).toContainText("nest(n=1)");
      await button("Previous").click();
      await expect(frames.first()).toContainText("nest(n=0)");
      await expect(
        page.getByText("Returned · 0", { exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(1);
      await page.setViewportSize({ width: 640, height: 320 });
      await seek(js ? 50 : 53);
      await expect(frames.first()).toContainText("nest(n=49)");
      await expect(frames).toHaveCount(3);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(1);
      if (await button("Code").isVisible()) await button("Code").click();
      await page.getByLabel(/Arguments · JSON/).fill("[0]");
      await button("Run").click();
      await expect(result).toHaveText("Result · 0", { timeout: 35000 });
      await expect(stack).toHaveCount(0);
    },
  );
}
