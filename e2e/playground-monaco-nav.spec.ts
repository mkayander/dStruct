import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  clickAppBarHomeLink,
  collectMonacoRuntimeErrors,
  collectPythonRunnerRuntimeErrors,
  visiblePlaygroundMonacoEditor,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";
import { INVERT_BINARY_TREE_CANONICAL_PATH } from "./helpers/playgroundRoute";

const PLAYGROUND_PYTHON_URL = `${INVERT_BINARY_TREE_CANONICAL_PATH}?view=code&language=python`;

test.describe("playground runtime navigation", () => {
  test.describe.configure({ mode: "serial" });

  test("remounts Monaco after home and playground navigations", async ({
    page,
  }) => {
    test.setTimeout(120_000);

    const monacoErrors = collectMonacoRuntimeErrors(page);

    await page.goto("/");
    await dismissCookieBannerIfVisible(page);
    await page.evaluate(() => {
      localStorage.removeItem("lastPlaygroundPath");
    });

    for (let roundIndex = 0; roundIndex < 3; roundIndex += 1) {
      await page.getByTestId("cta-to-playground").click();
      await page.waitForURL(
        (url) =>
          url.pathname ===
            "/playground/studio-quick-sort-v1/case-1/solution-1" &&
          url.searchParams.get("demo") === "sort-v1",
        { timeout: 30_000 },
      );
      await waitForPlaygroundMonacoEditor(page);

      const editor = visiblePlaygroundMonacoEditor(page);
      for (const layer of [".monaco-editor-background", ".margin"]) {
        await expect(editor.locator(layer).first()).toHaveCSS(
          "background-color",
          "rgba(0, 0, 0, 0)",
        );
      }
      await clickAppBarHomeLink(page);
      await page.waitForURL((url) => url.pathname === "/", {
        timeout: 30_000,
      });
      await dismissCookieBannerIfVisible(page);
    }

    await page.goto(`${INVERT_BINARY_TREE_CANONICAL_PATH}?view=code`);
    await dismissCookieBannerIfVisible(page);
    await waitForPlaygroundMonacoEditor(page);

    await expect(visiblePlaygroundMonacoEditor(page)).toBeVisible();
    expect(monacoErrors).toEqual([]);
  });

  test("releases Pyodide worker after leaving playground with Python selected", async ({
    page,
  }) => {
    test.setTimeout(120_000);

    const runtimeErrors = [
      ...collectMonacoRuntimeErrors(page),
      ...collectPythonRunnerRuntimeErrors(page),
    ];

    await page.goto(PLAYGROUND_PYTHON_URL);
    await dismissCookieBannerIfVisible(page);
    await waitForPlaygroundMonacoEditor(page);

    await clickAppBarHomeLink(page);
    await page.waitForURL((url) => url.pathname === "/", { timeout: 30_000 });

    await page.goto(PLAYGROUND_PYTHON_URL);
    await dismissCookieBannerIfVisible(page);
    await waitForPlaygroundMonacoEditor(page);

    await expect(visiblePlaygroundMonacoEditor(page)).toBeVisible();
    expect(runtimeErrors).toEqual([]);
  });
});

test("mobile tabs preserve the mounted editor during keyboard navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/playground/studio-quick-sort-v1/case-1/solution-1?view=code&demo=sort-v1",
  );
  await dismissCookieBannerIfVisible(page);
  const tabs = page.getByRole("tablist", { name: "Playground" });
  const code = tabs.getByRole("tab", { name: "Code" });
  const browse = tabs.getByRole("tab", { name: "Browse" });
  const editor = page.locator("#code-view .monaco-editor").first();
  await expect(editor).toBeVisible({ timeout: 30000 });
  const original = await editor.elementHandle();
  await code.focus();
  await page.keyboard.press("Home");
  await expect(browse).toBeFocused();
  await expect(code).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("tabpanel", { name: "Browse", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#code-view")).toHaveAttribute("inert", "");
  await page.keyboard.press("ArrowRight");
  await expect(code).toBeFocused();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("tabpanel", { name: "Code", exact: true }),
  ).toBeVisible();
  await expect(editor).toBeVisible({ timeout: 30000 });
  expect(
    await editor.evaluate(
      (element, previous) => element === previous,
      original,
    ),
  ).toBe(true);
});
