import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";

test.use({ reducedMotion: "reduce" });

test("Home keeps the first replay and editor link within reach", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1212, 799],
    [1280, 800],
    [1024, 768],
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const control of [
      page.getByTestId("cta-to-playground"),
      page.getByRole("link", { name: /Help Pip escape/ }),
      page.getByRole("button", { name: "View code", exact: true }),
      page.locator("strong:visible").first(),
      page.getByRole("button", { name: "Step back" }),
      page.locator("main button[data-primary=true]").first(),
      page.getByRole("button", { name: "Step forward" }),
      page.locator('main input[type="range"]').first(),
    ]) {
      await expect(control, String(width)).toBeInViewport({ ratio: 0.99 });
      await expect
        .poll(() =>
          control.evaluate((element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return element.contains(
              document.elementFromPoint(x + width / 2, y + height / 2),
            );
          }),
        )
        .toBe(true);
    }
  }
});

test("laptop code panel leaves the scene and playback controls usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1212, height: 799 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const canvas = page.locator("canvas[data-renderer]");
  await expect(canvas).toBeVisible();
  await button("View code").press("Enter");
  const source = page.locator('pre:has(code[aria-current="step"])');
  await expect(source).toBeInViewport();
  await expect
    .poll(async () => {
      const scene = await canvas.boundingBox();
      const code = await source.boundingBox();
      return !!scene && !!code && scene.x + scene.width <= code.x + 1;
    })
    .toBe(true);
  for (const name of ["Step forward", "Step back", "Play"]) {
    await expect(button(name)).toBeInViewport({ ratio: 0.99 });
    await button(name).click();
  }
  await button("Pause").click();
  await expect(page.getByTestId("cta-to-playground")).toBeInViewport();
});

test("keyboard access to Code and Focus keeps the selected exchange", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Step forward").press("Enter");
  await button("View code").press("Enter");
  await expect(page.locator('code[aria-current="step"]')).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(button("Sound")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Focus mode")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button("Exit focus mode")).toBeInViewport();
  await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(button("Focus mode")).toBeFocused();
  await expect(page.getByTestId("cta-to-playground")).toHaveAttribute(
    "href",
    /demo=sort-v1&step=1$/,
  );
});

test("bare mobile Playground resumes the starter draft", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/playground");
  await dismissCookieBannerIfVisible(page);
  await waitForPlaygroundMonacoEditor(page);
  await expect(page).toHaveURL(/studio-invert-tree-v1\/case-1\/solution-1\?/);
  const editor = page.locator(".monaco-editor .view-lines:visible").first();
  await editor.locator(".view-line").first().click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText("/*resume-check*/");
  await expect(editor).toContainText("resume-check");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor).not.toContainText("resume-check");
  await page.keyboard.press("ControlOrMeta+y");
  await expect(editor).toContainText("resume-check");
  await expect(
    page.getByRole("img", { name: "Draft saved in this browser" }),
  ).toBeAttached();
  await page.goto("/playground");
  await waitForPlaygroundMonacoEditor(page);
  await expect(editor).toContainText("resume-check");
});

test("one stage keeps the selected operation, source and link in sync", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  for (const [scene, key, line] of [
    ["Sorting", "sort-v1", "swap(a, i, j)"],
    ["Tree", "tree-v1", "invert(node.left)"],
    ["Maze", "maze-v1", "q.push(n)"],
  ] as const) {
    await page.getByRole("button", { name: scene, exact: true }).click();
    await page.getByRole("button", { name: "Step forward" }).click();
    await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: /Edit this example/ }).first(),
    ).toHaveAttribute("href", new RegExp("demo=" + key + "&step=1$"));
    await expect(
      page
        .locator("#landing-capabilities-heading")
        .locator("..")
        .getByRole("link", { name: /Edit this example/ }),
    ).toHaveAttribute("href", new RegExp("demo=" + key + "&step=1$"));
    const code = page.getByRole("button", { name: "View code" });
    await code.click();
    await expect(page.locator('code[aria-current="step"]')).toContainText(line);
    await code.click();
    await page.getByRole("button", { name: "Step back" }).click();
    await expect(
      page.getByRole("button", { name: "Step back" }),
    ).toBeDisabled();
  }
  await page.getByRole("button", { name: "Graph", exact: true }).click();
  await page.getByRole("button", { name: "DFS", exact: true }).click();
  await expect(
    page.locator("output").filter({ hasText: "4 edges" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Dijkstra" }).click();
  await expect(
    page.locator("output").filter({ hasText: "Cost 6" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Change A/ }).click();
  await expect(
    page.locator("output").filter({ hasText: "Cost 4" }),
  ).toBeVisible();
});

test("the reviewed tree opens paused and Run replaces the recording", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await page.getByRole("button", { name: "Tree", exact: true }).click();
  await page.getByRole("button", { name: "Step forward" }).click();
  await page
    .getByRole("link", { name: /Edit this example/ })
    .first()
    .click();
  await waitForPlaygroundMonacoEditor(page);
  await expect(
    page.locator("strong:visible").filter({ hasText: /^Visiting node 2$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Run$/i }).click();
  await expect(
    page.locator("strong:visible").filter({ hasText: /^Visiting node 2$/ }),
  ).toHaveCount(0);
  await expect(
    page
      .locator("pre:visible")
      .filter({ hasText: /1,\s*3,\s*2,\s*7,\s*6,\s*5,\s*4/ })
      .first(),
  ).toBeVisible({ timeout: 15000 });
});

test("phone comparison switches the active trace, counters and editor link", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const link = page.getByTestId("cta-to-playground");
  await button("Compare 4").click();
  for (const algorithm of ["Bubble", "Insertion", "Selection"]) {
    await button(algorithm + " sort").click();
    await button("Step forward").click();
    await expect(link).toHaveAttribute(
      "href",
      new RegExp("demo=" + algorithm.toLowerCase() + "-v1&step=1$"),
    );
    await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
  }
  await button("Maze").click();
  await button("Compare 2").click();
  await expect(page.getByRole("row", { name: /Maze BFS/ })).toContainText("28");
  await button("Maze DFS").click();
  await button("Step forward").click();
  await expect(link).toHaveAttribute("href", /demo=maze-dfs-v1&step=1$/);
  await button("Graph").click();
  await button("Dijkstra").click();
  await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("phone code language follows the example, survives reload and opens Python", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const active = page.locator('code[aria-current="step"]');
  await button("View code").click();
  await button("Python").click();
  await expect(active).toContainText("values[i], values[j]");
  await expect(active).toBeInViewport();
  await page.reload();
  await button("View code").click();
  await expect(button("Python")).toHaveAttribute("aria-pressed", "true");
  for (const [family, statement] of [
    ["Maze", "queue.append"],
    ["Graph", "frontier"],
    ["Tree", "run(root.left)"],
  ] as const) {
    await button(family).click();
    await button("View code").click();
    await expect(active).toContainText(statement);
    await expect(button("Python")).toHaveAttribute("aria-pressed", "true");
  }
  await button("JavaScript").click();
  await expect(active).toContainText("invert(node.left)");
  const link = page.getByTestId("cta-to-playground");
  await expect(link).not.toHaveAttribute("href", /language=python/);
  await button("Python").click();
  await button("Step forward").click();
  await expect(link).toHaveAttribute(
    "href",
    /language=python&demo=tree-v1&step=1/,
  );
  await link.click();
  await waitForPlaygroundMonacoEditor(page);
  await expect(
    page
      .getByTestId("playground-monaco-editor")
      .locator(".view-lines:visible")
      .first(),
  ).toContainText(/def\s+run\(root\)/, { timeout: 30000 });
});

test("inspect pointer writes and nested calls without moving the swap", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("View code").click();
  const locals = page.getByRole("group", { name: "Variables" });
  const active = page.locator('code[aria-current="step"]');
  await expect(locals).toContainText("lo 0");
  await expect(locals).toContainText("hi 59");
  await button("Previous variable update").click();
  await expect(active).toContainText("j--");
  await button("Previous variable update").click();
  await expect(locals).toContainText("j 30");
  await button("Python").click();
  await expect(active).toContainText("j -= 1");
  await button("Next variable update").click();
  await expect(locals).toContainText("j 29");
  await expect(page.getByTestId("cta-to-playground")).toHaveAttribute(
    "href",
    /step=0$/,
  );
  await button("Step forward").click();
  await expect(locals).toContainText("lo 1");
  await button("Call stack").click();
  const frames = locals.getByRole("list", { name: "Call stack" });
  await expect(frames.getByRole("listitem")).toHaveCount(2);
  const running = frames.getByRole("button", { name: /sort\(1, 59\).*Active/ });
  await expect(running).toHaveAttribute("aria-pressed", "true");
  await frames.getByRole("button", { name: /sort\(0, 59\).*Waiting/ }).click();
  await expect(active).toContainText("sort(i, hi)");
  await expect(locals).toContainText("lo 0");
  await expect(page.getByTestId("cta-to-playground")).toHaveAttribute(
    "href",
    /step=1$/,
  );
  await button("JavaScript").click();
  await expect(active).toContainText("quickSort(a, i, hi)");
  await button("Python").click();
  await running.click();
  await expect(locals).toContainText("lo 1");
  await expect(active).toContainText("values[i], values[j]");
  await button("Step back").click();
  await expect(locals).toContainText("lo 0");
  await expect(locals).not.toContainText("(1, 59)");
  await expect(active).toContainText("values[i], values[j]");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("maze queue and stack expose actual next cells through rewind", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Maze").click();
  const active = page.locator('code[aria-current="step"]');
  await button("Sound").click();
  const unavailable = page.getByText(
    "Audio is unavailable. Playback can continue silently.",
  );
  await expect(
    page
      .locator('button[aria-label="Sound"][aria-pressed="true"]')
      .or(unavailable),
  ).toBeVisible();
  const audible = !(await unavailable.isVisible());
  if (!audible) await expect(button("Sound")).toBeDisabled();
  await button("View code").click();
  await expect(active).toContainText("q.push(n)");
  await button("Queue").click();
  const queue = page.getByRole("list", { name: "Queue" }).getByRole("listitem");
  await expect(queue).toHaveText(["1", "15"]);
  await button("Step forward").click();
  await expect(queue).toHaveText(["2", "16", "30"]);
  await button("Step back").click();
  await expect(queue).toHaveText(["1", "15"]);
  await expect(active).toContainText("q.push(n)");
  await button("Compare 2").click();
  await button("Maze DFS").click();
  await expect(button("Sound")).toHaveAttribute(
    "aria-pressed",
    String(audible),
  );
  if (audible) await button("Sound").click();
  await button("View code").click();
  await expect(active).toContainText("stack.pop()");
  await button("Python").click();
  await button("Stack").click();
  const stack = page.getByRole("list", { name: "Stack" }).getByRole("listitem");
  await expect(stack).toHaveText(["15", "1"]);
  await button("Step forward").click();
  await expect(page.locator("strong:visible")).toContainText(
    "Visiting cell 15",
  );
  await expect(stack.first()).toHaveText("30");
  await expect(active).toContainText("stack.pop()");
  await button("Step back").click();
  await expect(stack).toHaveText(["15", "1"]);
  await expect(active).toContainText("stack.pop()");
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("slider").first().press("End");
  await expect(
    page.getByRole("list", { name: "Path" }).getByRole("listitem"),
  ).toHaveCount(65);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("each sort keeps its editor destination and active assignment on reverse", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const link = page.getByTestId("cta-to-playground");
  const active = page.locator('code[aria-current="step"]');
  for (const [name, slug, key, assignment] of [
    ["Quick", "quick", "sort", "values[i], values[j]"],
    ["Bubble", "bubble", "bubble", "values[i], values[i+1]"],
    ["Insertion", "insertion", "insertion", "values[j-1], values[j]"],
    ["Selection", "selection", "selection", "values[i], values[smallest]"],
  ] as const) {
    if (name !== "Quick") {
      if (!(await button(name + " sort").isVisible()))
        await button("Compare 4").click();
      await button(name + " sort").click();
    }
    const target =
      "/playground/studio-" + slug + "-sort-v1/case-1/solution-1?view=code";
    await button("View code").click();
    await expect(active).toContainText("swap(a,");
    await button("Step forward").click();
    await expect(link).toHaveAttribute(
      "href",
      target + "&demo=" + key + "-v1&step=1",
    );
    await button("Python").click();
    await expect(active).toContainText(assignment);
    await button("Step back").click();
    await expect(active).toContainText(assignment);
    await expect(link).toHaveAttribute(
      "href",
      target + "&language=python&demo=" + key + "-v1&step=0",
    );
    await button("JavaScript").click();
    await expect(active).toContainText("swap(a,");
    await page.getByRole("slider").first().press("End");
    await expect(active).toContainText("return values");
    await expect(page.locator("strong:visible")).toContainText(
      "All 60 values in order",
    );
    await button("View code").click();
  }
});
