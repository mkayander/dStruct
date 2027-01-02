import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test("Pip saves separate drafts and exports runnable examples with guest execution disabled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const runnerRequests: string[] = [];
  page.on("request", (request) => {
    if (
      ["dstruct-runner.vercel.app", "127.0.0.1:4174"].includes(
        new URL(request.url()).host,
      )
    )
      runnerRequests.push(request.url());
  });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const select = page.getByRole("combobox", { name: "Language", exact: true });
  const editor = page.getByTestId("pip-editor");
  const lines = editor.locator(".monaco-editor .view-lines:visible");
  async function replace(code: string) {
    await waitForPlaygroundMonacoEditor(page);
    await lines
      .locator(".view-line")
      .first()
      .click({ position: { x: 5, y: 5 }, timeout: 30000 });
    await pasteMonacoSource(page, code);
  }
  await expect(page.getByText(/Running code here is disabled/)).toBeVisible();
  await expect(action("Run code")).toHaveCount(0);
  await expect(action("Download example")).toHaveCount(1);
  await expect(
    page.getByRole("button", {
      name: /^(Interview|Commands|Draw|Run moves|Test route)$/,
    }),
  ).toHaveCount(0);
  await waitForPlaygroundMonacoEditor(page);
  await expect(editor).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(editor.locator(".monaco-editor-background").first()).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  const details = action("Task details");
  await expect(details).toHaveAttribute("aria-expanded", "false");
  const map = page.getByRole("img", { name: /3D maze/ });
  const initial = await map.boundingBox();
  await details.click();
  await expect(details).toHaveAttribute("aria-expanded", "true");
  expect(await map.boundingBox()).toEqual(initial);
  await action("Close task details").click();
  await action("Show first move").click();
  await expect(page.getByText("return [0, 1];", { exact: true })).toBeVisible();
  await action("Apply edit").click();
  await expect(lines).toContainText("[0, 1]");
  await expect(action("Run code")).toHaveCount(0);
  await expect(action("Download example")).toBeInViewport();
  const mac = await page.evaluate(() =>
    navigator.userAgent.includes("Macintosh"),
  );
  await page.keyboard.press(mac ? "Meta+z" : "Control+z");
  await expect(lines).toContainText("[0]");
  await action("Code").click();
  await expect(editor).toBeInViewport();
  await expect(details).toHaveAttribute("aria-expanded", "false");
  const samples = [
    [
      "javascript",
      "function escapeMaze(grid) { return []; }",
      "js",
      "console.log(escapeMaze",
    ],
    [
      "python",
      "def escape_maze(grid):\n    return []",
      "py",
      "print(escape_maze",
    ],
  ] as const;
  for (const [language, code, extension, prefix] of samples) {
    await select.selectOption(language);
    await replace(code);
    const downloading = page.waitForEvent("download");
    await action("Download example").click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe("pip-1." + extension);
    const stream = await file.createReadStream();
    let content = "";
    for await (const chunk of stream) content += chunk.toString();
    content = content.replaceAll("\r\n", "\n");
    const start = code + "\n\n" + prefix + "(";
    expect(content.startsWith(start)).toBe(true);
    expect(content.endsWith("))\n")).toBe(true);
    const grid = JSON.parse(content.slice(start.length, -3));
    expect(grid).toHaveLength(5);
    expect(grid[1]).toEqual([0, 1, 0, 0, 0]);
  }
  await page.reload();
  await expect(select).toHaveValue("python");
  await waitForPlaygroundMonacoEditor(page);
  await expect(lines).toContainText("escape_maze");
  await expect(lines).toContainText("return []");
  await select.selectOption("javascript");
  await expect(lines).toContainText("escapeMaze");
  await expect(lines).toContainText("return []");
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
  await expect(page.locator("iframe[title='Isolated execution']")).toHaveCount(
    0,
  );
  expect(runnerRequests).toEqual([]);
});

test("Pip level and water controls survive reload without awarding progress", async ({
  page,
}) => {
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const level = page.getByRole("button", { name: /^Level 8 / });
  await level.click();
  const day = page.getByLabel("Water timeline");
  await day.press("Home");
  for (let i = 0; i < 7; i++) await day.press("ArrowRight");
  await page.reload();
  await expect(level).toHaveAttribute("aria-current", "step");
  await expect(day).toHaveValue("7");
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run code" })).toHaveCount(0);
});

test("Pip supports wheel, pinch and keyboard zoom without extra buttons", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Chromium touch input");
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const map = page.getByRole("img", { name: /3D maze/ });
  await expect(map).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Zoom in|Zoom out/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close task details" }).click();
  const bar = page.getByTestId("app-bar");
  await page.getByRole("button", { name: "Hide app bar" }).click();
  await expect(bar).toBeHidden();
  await expect(page.getByRole("main")).toHaveCSS("height", "840px");
  await page.getByRole("button", { name: "Show app bar" }).click();
  await expect(bar).toBeVisible();
  const reset = page.getByRole("button", { name: "Reset", exact: true });
  const column = page.getByRole("main").locator(":scope > section").first();
  await expect(column).toHaveCSS("background-image", "none");
  await expect(column).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(column).toHaveCSS("box-shadow", "none");
  await map.press("+");
  await expect(map).toHaveAccessibleName(/115%/);
  await map.press("-");
  await expect(map).toHaveAccessibleName(/100%/);
  await page.mouse.move(900, 400);
  await expect(async () => {
    await page.mouse.wheel(0, -120);
    await expect(map).not.toHaveAccessibleName(/100%/, { timeout: 500 });
  }).toPass({ timeout: 8000 });
  await reset.click();
  await expect(map).toHaveAccessibleName(/100%/);
  const session = await page.context().newCDPSession(page);
  const touches = (radius: number) =>
    [900 - radius, 900 + radius].map((x, id) => ({ x, y: 400, id }));
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: touches(50),
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: touches(100),
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await session.detach();
  await expect(map).toHaveAccessibleName(/160%/);
  await reset.click();
  await expect(map).toHaveAccessibleName(/100%/);
});

test("Pip formats both drafts locally, supports undo and preserves incomplete code", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const external: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    if (
      request.url().startsWith("http") &&
      new URL(request.url()).origin !== origin
    )
      external.push(new URL(request.url()).origin);
  });
  const button = page.getByRole("button", { name: "Format code", exact: true });
  const language = page.getByRole("combobox", {
    name: "Language",
    exact: true,
  });
  const editor = page.getByTestId("pip-editor");
  const lines = editor.locator(".view-lines:visible");
  const mac = await page.evaluate(() =>
    navigator.userAgent.includes("Macintosh"),
  );
  async function replace(code: string) {
    await waitForPlaygroundMonacoEditor(page);
    await lines
      .locator(".view-line")
      .first()
      .click({ position: { x: 5, y: 5 } });
    await pasteMonacoSource(page, code);
  }
  for (const [lang, code, invalid] of [
    [
      "javascript",
      "function escapeMaze(grid){return [1,2]}",
      "function escapeMaze( {",
    ],
    ["python", "def escape_maze(grid): return [1,2]", "def escape_maze(:"],
  ] as const) {
    await language.selectOption(lang);
    await replace(code);
    await expect(lines).toContainText(code);
    const before = await editor.evaluate((element: HTMLElement) => [
      element.offsetTop,
      element.offsetHeight,
    ]);
    await button.click();
    await expect(page.getByText("Formatted", { exact: true })).toBeAttached({
      timeout: 30000,
    });
    await expect(lines).toContainText("[1, 2]");
    expect(
      await editor.evaluate((element: HTMLElement) => [
        element.offsetTop,
        element.offsetHeight,
      ]),
    ).toEqual(before);
    await page.keyboard.press("Shift+Alt+f");
    await expect(
      page.getByText("Already formatted", { exact: true }),
    ).toBeAttached({ timeout: 30000 });
    await page.keyboard.press(mac ? "Meta+z" : "Control+z");
    await expect(lines).toContainText("[1,2]");
    await replace(invalid);
    await button.click();
    await expect(
      page.getByText("Check the syntax before formatting."),
    ).toBeVisible({ timeout: 30000 });
    await expect(lines).toContainText(invalid);
  }
  expect(external).toEqual([]);
});

test("a slow Python formatter cannot overwrite newer edits", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  const file = "**/ruff_wasm_bg*.wasm";
  await page.route(
    file,
    async (route) => {
      await gate.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("python");
  const button = page.getByRole("button", { name: "Format code", exact: true });
  const lines = page.getByTestId("pip-editor").locator(".view-lines:visible");
  await waitForPlaygroundMonacoEditor(page);
  const next = "def escape_maze(grid): return [0,5]";
  try {
    const loading = page.waitForRequest(file, { timeout: 15000 });
    await button.click();
    await loading;
    await expect(button).toHaveAttribute("aria-busy", "true");
    await lines
      .locator(".view-line")
      .first()
      .click({ position: { x: 5, y: 5 } });
    await pasteMonacoSource(page, next);
    await expect(button).toBeEnabled();
  } finally {
    gate.resolve();
  }
  await expect(lines).toContainText(next);
  await button.click();
  await expect(lines).toContainText("[0, 5]", { timeout: 30000 });
});

test("Pip keeps the board and primary action in view across portrait, rotation and return", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const scene = page.getByRole("img", { name: /3D maze/ });
  const download = page.getByRole("button", { name: "Download example" });
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [412, 915],
    [320, 640],
    [568, 320],
    [844, 390],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);

    await expect(scene).toBeInViewport({ ratio: 0.99 });
    await expect(download).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByText(/Reach the gold beacon/)).toBeInViewport();
    expect((await scene.boundingBox())!.height).toBeGreaterThanOrEqual(
      height < 640 ? 210 : 220,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Code", exact: true }).click();
  const lines = page.getByTestId("pip-editor").locator(".view-lines:visible");
  await pasteMonacoSource(page, "function escapeMaze(grid) { return [0, 5]; }");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(lines).toContainText("[0, 5]");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await waitForPlaygroundMonacoEditor(page);
  await expect(lines).toContainText("[0, 5]");
  await expect(scene).toBeInViewport({ ratio: 0.99 });
  await expect(download).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByTestId("pip-first-move")).toHaveCount(0);
});

test("Pip keeps unsaved work per level and language while storage is blocked", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    }),
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const language = page.getByRole("combobox", {
    name: "Language",
    exact: true,
  });
  const editor = page.getByTestId("pip-editor");
  const level = (number: number) =>
    page.getByRole("button", { name: new RegExp("^Level " + number + " ") });
  async function edit(source: string) {
    await waitForPlaygroundMonacoEditor(page);
    await page.getByRole("button", { name: "Code", exact: true }).click();
    await pasteMonacoSource(page, source);
    await expect(editor).toContainText(source);
  }
  await edit("function escapeMaze(grid) { return [0,5]; }");
  await expect(page.getByText(/Local storage unavailable/)).toBeVisible();
  await language.selectOption("python");
  await edit("def escape_maze(grid): return [0,1]");
  await language.selectOption("javascript");
  await expect(editor).toContainText("[0,5]");
  await level(3).click();
  await edit("function escapeMaze(grid) { return [0,1,2]; }");
  await level(1).click();
  await expect(editor).toContainText("[0,5]");
  await language.selectOption("python");
  await expect(editor).toContainText("[0,1]");
  await expect(page.getByText(/Local storage unavailable/)).toBeVisible();
});

test("Home resumes only the current viewer and progress reset preserves drafts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const tracking: string[] = [];
  await page.route(/\/_vercel\/(insights|speed-insights)\//, async (route) => {
    tracking.push(new URL(route.request().url()).pathname);
    await route.fulfill({ contentType: "text/javascript", body: "" });
  });
  let signedIn = false;
  await page.route("**/api/auth/session*", (route) =>
    route.fulfill({ json: signedIn ? { user: { id: "other" } } : {} }),
  );
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const start = page.getByRole("link", { name: /Help Pip escape/ });
  await start.click();
  const level = page.getByRole("button", { name: /^Level 3 / });
  await level.click();
  await waitForPlaygroundMonacoEditor(page);
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await pasteMonacoSource(page, "function escapeMaze(grid) { return [0,5]; }");
  await expect(page.getByTestId("pip-editor")).toContainText("[0,5]");
  await page.goBack();
  const resume = page.getByRole("link", { name: /Continue with Pip.*Level 3/ });
  await expect(resume).toBeVisible();
  signedIn = true;
  await page.reload();
  await expect(start).toBeVisible();
  await expect(resume).toHaveCount(0);
  signedIn = false;
  await page.reload();
  await resume.click();
  await expect(level).toHaveAttribute("aria-current", "step");
  await page.evaluate(() =>
    localStorage.setItem(
      "dstruct:pip:solver:v1:null",
      JSON.stringify({ level: 2, mask: 4 }),
    ),
  );
  await page.reload();
  await page.getByText("Progress · 1/8 checked").click();
  await page.getByRole("button", { name: "Reset checked levels" }).click();
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
  await level.click();
  await waitForPlaygroundMonacoEditor(page);
  await expect(page.getByTestId("pip-editor")).toContainText("[0,5]");
  expect(tracking).toEqual([]);
});

test("A shorter-route attempt preserves the first solver and survives reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const level = (number: number) =>
    page.getByRole("button", { name: new RegExp("^Level " + number + " ") });
  const editor = page.getByTestId("pip-editor");
  const code = page.getByRole("button", { name: "Code", exact: true });
  async function edit(source: string) {
    await waitForPlaygroundMonacoEditor(page);
    await code.click();
    await pasteMonacoSource(page, source);
    await expect(editor).toContainText(source);
  }
  const first = "function escapeMaze(grid) { return [0,5]; }";
  const retry = "function escapeMaze(grid) { return [0,1]; }";
  await edit(first);
  await level(2).click();
  await expect(editor).toContainText(first);
  await edit(retry);
  await level(1).click();
  await expect(editor).toContainText(first);
  await page.reload();
  await expect(editor).toContainText(first);
  await level(2).click();
  await expect(editor).toContainText(retry);
});
