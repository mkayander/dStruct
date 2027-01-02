import { expect, type Page, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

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
    await pasteMonacoSource(page, text);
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

test.describe("phone playground", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 740 } });
  test("example playback fits landscape and output tabs keep focus when expanded", async ({
    page,
  }) => {
    const tab = (name: string) => page.getByRole("tab", { name, exact: true });
    await page.goto(
      "/playground/studio-graph-bfs-v1/case-1/solution-1?view=code&demo=graph-bfs-v1",
    );
    await dismissCookieBannerIfVisible(page);
    await waitForPlaygroundMonacoEditor(page);
    await tab("Results").tap();
    await expect(
      page.getByRole("button", { name: "Show live input" }),
    ).toBeVisible();
    await page.setViewportSize({ width: 568, height: 320 });
    const next = page.getByRole("button", { name: "Next graph step" });
    await expect(next).toBeInViewport({ ratio: 0.99 });
    await next.tap();
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(
      page.getByRole("button", { name: "Expand output" }),
    ).toBeVisible();
    await tab("Output").press("ArrowRight");
    await expect(tab("Operations")).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Collapse output" }),
    ).toBeVisible();
  });
  test("guest draft survives an immediate reload and runs the restored code", async ({
    page,
  }) => {
    const { run } = await openTreeEditor(page);
    const lines = page.locator("#code-view .monaco-editor .view-lines").first();
    await lines.locator(".view-line").first().tap();
    await page.keyboard.press("ControlOrMeta+Home");
    await page.keyboard.insertText("// restored\n");
    await page.reload();
    await waitForPlaygroundMonacoEditor(page);
    const editor = page.locator(".monaco-editor .view-lines:visible").first();
    await expect(editor).toContainText("restored", { timeout: 30000 });
    await expect(
      page.getByRole("img", { name: "Draft saved in this browser" }),
    ).toBeAttached();
    await run.tap();
    await expect(
      page.getByRole("tab", { name: "Results", exact: true }),
    ).toHaveAttribute("aria-selected", "true", { timeout: 30000 });
    await page.getByRole("button", { name: "Expand output" }).tap();
    await expect(
      page.getByText("Matches this case", { exact: true }),
    ).toBeVisible({ timeout: 20000 });
  });

  test("an edit survives rotation, live playback and returning to code", async ({
    page,
    browserName,
  }) => {
    test.setTimeout(105000);
    const pythonDownloads: string[] = [];
    page.context().on("request", (request) => {
      if (request.url().includes("/pyodide/"))
        pythonDownloads.push(request.url());
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const { run } = await openTreeEditor(page);
    const tab = (name: string) => page.getByRole("tab", { name, exact: true });
    const results = page.locator("#results-view");
    const button = (name: string) =>
      results.getByRole("button", { name, exact: true });
    const editor = page
      .locator("#code-view .monaco-editor .view-lines")
      .first();
    await editor.locator(".view-line").first().tap();
    await page.keyboard.press("ControlOrMeta+Home");
    await page.keyboard.insertText("// rotation-check\n");
    await expect(editor).toContainText("rotation-check");
    // A soft keyboard can shrink only visualViewport without changing the CSS breakpoint.
    if (browserName === "chromium") {
      await page.evaluate(() => {
        const viewport = window.visualViewport!;
        Object.defineProperty(viewport, "height", {
          configurable: true,
          value: 390,
        });
        viewport.dispatchEvent(new Event("resize"));
      });
      await expect
        .poll(() =>
          page
            .getByRole("navigation")
            .filter({ has: tab("Code") })
            .evaluate((element) => element.getBoundingClientRect().bottom),
        )
        .toBeLessThanOrEqual(391);
      await expect
        .poll(() =>
          editor.evaluate(
            (element) => element.closest(".monaco-editor")!.clientHeight,
          ),
        )
        .toBeGreaterThan(110);
      await page.evaluate(() => {
        const viewport = window.visualViewport!;
        Reflect.deleteProperty(viewport, "height");
        viewport.dispatchEvent(new Event("resize"));
      });
    }
    await page.setViewportSize({ width: 667, height: 375 });
    await expect(tab("Code")).toHaveAttribute("aria-selected", "true");
    await expect(editor).toContainText("rotation-check");
    await expect(run).toBeInViewport({ ratio: 0.99 });
    await run.tap();
    await expect(tab("Results")).toHaveAttribute("aria-selected", "true", {
      timeout: 20000,
    });
    await expect(
      results.getByText("Matches this case", { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    const canvas = results.locator("canvas[data-renderer]");
    await expect(canvas).toBeVisible();
    await expect(button("Replay")).toBeVisible({ timeout: 15000 });
    for (const [width, height] of [
      [568, 320],
      [412, 915],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          canvas.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return (
              rect.height >= 100 &&
              rect.width >= 240 &&
              [0.1, 0.5, 0.9].every((part) =>
                element.parentElement?.contains(
                  document.elementFromPoint(
                    rect.x + rect.width / 2,
                    rect.y + rect.height * part,
                  ),
                ),
              )
            );
          }),
        )
        .toBe(true);
      await button("Step back").tap();
      await expect(button("Step forward")).toBeEnabled();
      await button("Step forward").tap();
      await expect(button("Replay")).toBeVisible();
    }
    if (browserName === "chromium") {
      const box = (await canvas.boundingBox())!;
      const session = await page.context().newCDPSession(page);
      const centerX = box.x + box.width / 2,
        centerY = box.y + box.height / 2;
      for (const offset of [0, 30, 70]) {
        await session.send("Input.dispatchTouchEvent", {
          type: offset ? "touchMove" : "touchStart",
          touchPoints: [{ x: centerX + offset, y: centerY, id: 1 }],
        });
      }
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await button("Reset view").tap();
      await expect(button("Reset view")).toHaveCount(0);
    }
    const flatNode = results.getByTitle("15", { exact: true });
    await expect(flatNode).toBeHidden();
    await button("2D").tap();
    await expect(canvas).toHaveCount(0);
    await expect(flatNode).toBeVisible();
    await button("3D").tap();
    await expect(canvas).toBeVisible();
    await expect(flatNode).toBeHidden();
    await page.setViewportSize({ width: 320, height: 568 });
    await button("Expand output").tap();
    await expect(
      results.getByText("Matches this case", { exact: true }),
    ).toBeVisible();
    await tab("Code").tap();
    await expect(editor).toContainText("rotation-check");
    await expect(run).toBeInViewport({ ratio: 0.99 });
    expect(pythonDownloads).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test("3D is the default outside replay and sound follows the tab into live data", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const source = AudioBufferSourceNode.prototype;
    source.start = new Proxy(source.start, {
      apply(target, receiver, args) {
        if (receiver.buffer?.length) {
          document.documentElement.dataset.channels = String(
            receiver.buffer.numberOfChannels,
          );
          document.documentElement.dataset.lastCue = String(
            receiver.buffer.length,
          );
        }
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  await button("Sound").click();
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
  const cues = page.locator("html");
  for (const name of ["Step forward", "Step back"]) {
    await cues.evaluate((element) => element.removeAttribute("data-last-cue"));
    await button(name).click();
    await expect(cues).toHaveAttribute("data-last-cue", /^[1-9]/);
  }
  await button("Maze").click();
  for (const name of ["Step forward", "Step back"]) {
    await cues.evaluate((element) => element.removeAttribute("data-channels"));
    await button(name).click();
    await expect(cues).toHaveAttribute("data-channels", "2");
  }
  const timeline = page.getByRole("slider").first();
  for (const key of ["ArrowRight", "ArrowLeft"]) {
    await cues.evaluate((element) => element.removeAttribute("data-channels"));
    await timeline.press(key);
    await expect(cues).toHaveAttribute("data-channels", "2");
  }
  await button("Tree").click();
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
  await page.goto(
    "/playground/studio-quick-sort-v1/case-1/solution-1?view=code",
  );
  await waitForPlaygroundMonacoEditor(page);
  await button("Run").click();
  await expect(button("2D")).toBeVisible({ timeout: 20000 });
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute(
    "data-last-cue",
    /^[1-9]/,
    { timeout: 15000 },
  );
  await button("Sound").click();
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  await page.goto("/");
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
});

test("tablet playback separates seeking from stepping and timing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(
    "/playground/studio-quick-sort-v1/case-1/solution-1?view=code&demo=sort-v1",
  );
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Run").click();
  await button("Pause").click({ timeout: 20000 });
  const seek = page.getByRole("slider", { name: "Operation", exact: true });
  const interval = page.getByRole("spinbutton", { name: "Playback interval" });
  for (const control of [seek, interval, button("Step forward")])
    await expect(control).toBeInViewport({ ratio: 0.99 });
  const track = await seek.boundingBox();
  expect(track!.width).toBeGreaterThan(280);
  expect(track!.y + track!.height).toBeLessThanOrEqual(
    (await interval.boundingBox())!.y,
  );
  await interval.fill("200");
  await seek.press("Home");
  await button("Step forward").click();
  await expect(seek).toHaveValue("1");
  await expect(interval).toHaveValue("200");
});

test("an edited tree keeps repeated values, source and the selected write through renderer changes", async ({
  page,
  browserName,
}) => {
  const { run, replace } = await openTreeEditor(page);
  await replace(`return function partial(root) {
  const kept = root.left;
  const skipped = root.right;
  kept.val = 7;
  skipped.val = 7;
  root.left = skipped;
  root.right = kept;
  return root;
}`);
  await run.click();
  const mismatch = page.getByText("Differs on this case", { exact: true });
  await expect(mismatch).toBeVisible({ timeout: 20000 });
  const slider = page.getByRole("slider", { name: "Operation", exact: true });
  const canvas = page.locator("canvas[data-renderer]");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await slider.press("End");

  const editor = page.locator(".monaco-editor .view-lines:visible").first();
  const activeLine = page.locator(".dstruct-editor-playback-line:visible");
  const selected = async (position: string, statement: string) => {
    await expect(slider).toHaveValue(position);
    await expect(activeLine).toHaveCount(1);
    const source = editor.locator(".view-line").filter({ hasText: statement });
    await expect
      .poll(async () => {
        const line = await source.boundingBox();
        const highlight = await activeLine.boundingBox();
        return line && highlight ? Math.abs(line.y - highlight.y) : Infinity;
      })
      .toBeLessThan(2);
  };
  const output = page.getByText(/1,\s*7,\s*7,\s*6,\s*7,\s*4,\s*5/).first();
  await expect(output).toBeVisible();
  await selected("3", "root.right = kept");
  await button("Step back").click();
  await selected("2", "skipped.val = 7");
  const repeated = page.getByText(/Live · root\s*· 7/);
  await expect(repeated).toBeVisible();
  if (browserName === "chromium") {
    await expect(canvas).toHaveAttribute("data-renderer", "webgl2");
    const restored = await canvas.evaluate((item: HTMLCanvasElement) => {
      const extension = item
        .getContext("webgl2")
        ?.getExtension("WEBGL_lose_context");
      if (!extension) return false;
      // The discarded canvas can receive a late restore. It must stay detached.
      return new Promise<boolean>((resolve) => {
        item.addEventListener(
          "webglcontextrestored",
          () => resolve(!item.isConnected),
          { once: true },
        );
        item.addEventListener(
          "webglcontextlost",
          () => requestAnimationFrame(() => extension.restoreContext()),
          { once: true },
        );
        extension.loseContext();
      });
    });
    expect(restored).toBe(true);
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("data-renderer", "canvas");
    await selected("2", "skipped.val = 7");
    await expect(repeated).toBeVisible();
  }
  await button("2D").click();
  await expect(canvas).toHaveCount(0);
  await selected("2", "skipped.val = 7");
  await expect(output).toBeVisible();
  await button("3D").click();
  await expect(canvas).toHaveCount(1);
  await expect(repeated).toBeVisible();
  await button("Step back").click();
  await selected("1", "kept.val = 7");
  await expect(repeated).toBeVisible();
  await button("Step forward").click();
  await selected("2", "skipped.val = 7");
  await button("Step forward").click();
  await selected("3", "root.right = kept");
  await expect(mismatch).toBeVisible();
  await expect(output).toBeVisible();
  await expect(editor).toContainText("function partial");
});
