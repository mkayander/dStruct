import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  collectMonacoRuntimeErrors,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

for (const mobile of [false, true]) {
  test(
    "Monaco, entry selection, step and revisions · " +
      (mobile ? "phone" : "desktop"),
    async ({ page, browserName }) => {
      const errors = collectMonacoRuntimeErrors(page);
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const isolated = page.locator('iframe[title="Isolated execution"]');
      await page.goto("http://localhost:3113/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await dismissCookieBannerIfVisible(page);
      await waitForPlaygroundMonacoEditor(page);
      await button("Paste code").click();
      // Firefox synthesizes two input events for a single multiline
      // insertText. Send Enter between lines through Monaco's keyboard path.
      const source = [
        "function helper(v) { return v + 1 }",
        "function increment(value) {",
        "let total = value",
        "total += 3",
        "return helper(total)",
        "}",
      ];
      if (browserName !== "firefox")
        await page.keyboard.insertText(source.join("\n"));
      else
        for (const [index, line] of source.entries()) {
          if (index) await page.keyboard.press("Enter");
          await page.keyboard.insertText(line);
        }
      await expect(page.getByLabel("Entry point", { exact: true })).toHaveValue(
        "",
      );
      await button("Run").click();
      await expect(page.locator("output")).toContainText("Choose a function");
      await expect(isolated).toHaveCount(0);
      await page
        .getByLabel("Choose entry point", { exact: true })
        .selectOption("increment");
      await page.getByLabel(/Arguments · JSON/).fill('{"value":0}');
      await button("Run").click();
      await expect(page.locator("output")).toHaveText("Result · 4", {
        timeout: 30000,
      });
      await expect(button("Pin total")).toContainText("0 → 3");
      const line = page.locator("[data-source-line]");
      const marker = page.locator(
        ".monaco-editor .margin-view-overlays .cldr + .line-numbers",
      );
      await expect(line).toHaveAttribute("data-source-line", "4");
      if (mobile) await button("Code").click();
      await expect(marker).toHaveText("4");
      if (mobile) await button("Results").click();
      await button("Previous").click();
      await expect(line).toHaveAttribute("data-source-line", "3");
      if (mobile) await button("Code").click();
      await expect(marker).toHaveText("3");
      await button("Paste code").click();
      await page.keyboard.insertText(
        "function fallback(amount) {return 2 * amount}",
      );
      await expect(page.getByLabel("Entry point", { exact: true })).toHaveValue(
        "fallback",
      );
      await expect(marker).toHaveCount(0);
      await expect(page.locator("output")).toBeEmpty();
      await expect(page.getByText(/Edited since/)).toBeVisible();
      await expect(isolated).toHaveCount(0);
      await expect(page.locator(".monaco-editor")).toHaveCount(1);
      // An edit changes only the current language's local draft.
      await button("Python").click();
      await expect(page.getByLabel("Entry point", { exact: true })).toHaveValue(
        "sort",
      );
      await button("Paste code").click();
      await page.keyboard.insertText("def add_two(amount):");
      await page.keyboard.press("Enter");
      await page.keyboard.insertText("    return amount + 2");
      await expect(page.getByLabel("Entry point", { exact: true })).toHaveValue(
        "add_two",
      );
      await page.getByLabel(/Arguments · JSON/).fill("[2]");
      await button("Run").click();
      await expect(page.locator("output")).toHaveText("Result · 4", {
        timeout: 35000,
      });
      if (mobile) await button("Code").click();
      await button("JavaScript").click();
      await expect(page.getByLabel("Entry point", { exact: true })).toHaveValue(
        "fallback",
      );
      await expect(page.getByLabel(/Arguments · JSON/)).toHaveValue(
        '{"value":0}',
      );
      await expect(marker).toHaveCount(0);
      await expect(page.locator("output")).toBeEmpty();
      expect(errors).toEqual([]);
    },
  );
}
