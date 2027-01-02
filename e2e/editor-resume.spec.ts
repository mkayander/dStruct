import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test.use({
  hasTouch: true,
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});

test("the Home menu releases the mobile starter for Run and browser Back", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const menu = page.getByRole("button", { name: "Open options" });
  await menu.press("Enter");
  await page
    .getByRole("dialog", { name: "Main Menu" })
    .getByTestId("app-bar-nav-playground")
    .press("Enter");
  await waitForPlaygroundMonacoEditor(page);
  await expect(page).toHaveURL(/studio-invert-tree-v1\/case-1\/solution-1/);
  await expect(page.locator("dialog:modal")).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).tap();
  await page.getByRole("button", { name: "Expand output" }).tap();
  await expect(
    page.getByText("Matches this case", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await page.goBack();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.tap();
  await expect(page.getByRole("dialog", { name: "Main Menu" })).toBeVisible();
});

test("an offline tab round trip keeps a pasted selection, scroll and undo history", async ({
  page,
  context,
}) => {
  await page.goto(
    "/playground/studio-invert-tree-v1/case-1/solution-1?view=code&demo=tree-v1",
  );
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const lines = page.locator("#code-view .monaco-editor .view-lines").first();
  await lines.locator(".view-line").first().tap();
  await pasteMonacoSource(
    page,
    "// padding\n".repeat(90) + "return invert // selected",
  );
  await expect(lines).toContainText("selected");
  // WebKit can expose macOS editor keybindings on a Windows host.
  const mac = await page.evaluate(() =>
    navigator.userAgent.includes("Macintosh"),
  );
  for (const _ of "selected") await page.keyboard.press("Shift+ArrowLeft");
  const selection = page
    .locator("#code-view .monaco-editor .selected-text")
    .first();
  await expect(selection).toBeVisible();
  const input = page.locator(":focus");
  const original = await input.elementHandle();
  if (!original) throw new Error("Monaco did not retain focus after paste");
  await context.setOffline(true);
  try {
    const tab = (name: string) => page.getByRole("tab", { name, exact: true });
    await tab("Results").tap();
    await expect(tab("Results")).toHaveAttribute("aria-selected", "true");
    await tab("Code").tap();
    await expect(lines).toContainText("selected");
    await original.focus();
    await page.keyboard.insertText("changed");
    await expect(lines).toContainText("changed");
    await expect(lines).not.toContainText("selected");
    await page.keyboard.press(mac ? "Meta+z" : "Control+z");
    await expect(lines).toContainText("selected");
    await expect(lines).not.toContainText("changed");
  } finally {
    await context.setOffline(false);
  }
});

test("generic Playground restores the Python example without replaying the old step", async ({
  page,
}) => {
  const path = "/playground/studio-quick-sort-v1/case-1/solution-1";
  await page.goto(path + "?view=code&demo=sort-v1&step=2&language=python");
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const lines = page.locator(".monaco-editor .view-lines:visible").first();
  await lines.locator(".view-line").first().tap();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText("#resumePython\n");
  await expect(lines).toContainText("resumePython");
  await page.goto("/playground?view=code");
  await waitForPlaygroundMonacoEditor(page);
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === path &&
      url.searchParams.get("language") === "python" &&
      !url.searchParams.has("step"),
  );
  await expect(lines).toContainText("resumePython");
  await page.goBack();
  await expect(page).toHaveURL(
    (url) => url.pathname === path && url.searchParams.get("step") === "2",
  );
});
