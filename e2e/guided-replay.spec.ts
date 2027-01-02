import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test.use({ hasTouch: true });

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
  await pasteMonacoSource(
    page,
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
  const replay = page.getByRole("button", { name: "Replay", exact: true });
  const play = page.getByRole("button", { name: "Play", exact: true });
  await expect(replay).toBeVisible();

  // Replay starts at zero. Home at that boundary emits no native change.
  await page.getByRole("spinbutton", { name: "Playback interval" }).fill("700");
  await replay.click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await scrubber.press("Home");
  await expect(play).toBeVisible();
  await expect(scrubber).toBeFocused();
  await expect(scrubber).toHaveValue("0");
  await scrubber.press("ArrowRight");
  await expect(scrubber).toHaveValue("1");
  await play.click();
  await scrubber.press("End");
  await expect(scrubber).toBeFocused();
  await expect(scrubber).toHaveValue("3");
  await expect(replay).toBeVisible();

  await replay.click();
  await scrubber.tap({ position: { x: 2, y: 12 } });
  await expect(play).toBeVisible();
  await expect(scrubber).toHaveValue("0");
});

test("the collapsed phone output distinguishes a source line from the operation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(
    "/playground/studio-skip-root-v1/case-1/solution-1?view=code&demo=debug",
  );
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await action("Run").click();
  const jump = action("Go to skipped swap · Line 5");
  await expect(jump).toBeInViewport({ ratio: 1, timeout: 15000 });
  await expect(page.getByText(/Try Case 2/)).toHaveCount(0);
  await jump.press("Enter");
  await expect(action("Show hint")).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByText(/Which children did the root keep/),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Code", exact: true }).click();
  await page
    .locator(".monaco-editor .view-lines:visible .view-line")
    .first()
    .click();
  await pasteMonacoSource(
    page,
    "return function mirror(root) { return root; }",
  );
  await action("Run").click();
  await expect(page.getByText("Differs on this case")).toBeVisible();
  await expect(jump).toHaveCount(0);
  await expect(action("Show hint")).toHaveCount(0);
});
