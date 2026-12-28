import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";

test("the skipped swap links to its source and a real edit fixes the result", async ({
  page,
}) => {
  await page.goto(
    "/playground/studio-skip-root-v1/case-1/solution-1?view=code&demo=debug",
  );
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const lines = page.locator(".monaco-editor .view-lines:visible").first();
  await expect(lines).toContainText("mirror", { timeout: 20000 });
  const run = page.getByRole("button", { name: "Run", exact: true });
  await run.click();
  await expect(page.getByText("Differs on this case")).toBeVisible({
    timeout: 15000,
  });
  await expect(
    page.getByText("[1,3,2,7,6,5,4]", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Go to skipped swap/ })
    .click({ timeout: 8000 });
  await page.getByRole("button", { name: "Show hint" }).click();
  await page.getByRole("button", { name: "Reveal fix" }).click();
  await expect(
    page.getByText("Remove the early return", { exact: false }),
  ).toBeVisible();
  await lines.locator(".view-line").first().click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    "return function mirror(root) { if (!root || (!root.left && !root.right)) return root; mirror(root.left); mirror(root.right); const left = root.left; root.left = root.right; root.right = left; return root; }",
  );
  await run.click();
  await expect(page.getByText("Matches this case")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("Try Case 2", { exact: false })).toBeVisible();
  const scrubber = page.getByRole("slider", { name: "Operation", exact: true });
  await scrubber.focus();
  await page.keyboard.press("Home");
  await expect(scrubber).toHaveValue("0");
  await page.keyboard.press("End");
  await expect(scrubber).toHaveValue("3");
});
