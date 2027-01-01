import { expect, type Page, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.use({ reducedMotion: "reduce" });

test("a phone without WebGL or audio can still step through all scenes and open the correct code", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await disableWebGL(page);
  await page.addInitScript(() => {
    Reflect.set(window, "AudioContext", undefined);
  });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const link = page.getByTestId("cta-to-playground");
  const surface = page.locator('canvas[data-renderer="canvas"]');
  for (const [name, slug, key] of [
    ["Sorting", "quick-sort", "sort"],
    ["Tree", "invert-tree", "tree"],
    ["Maze", "maze-bfs", "maze"],
  ] as const) {
    await button(name).click();
    await expect(surface).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(1);
    const href =
      "/playground/studio-" +
      slug +
      "-v1/case-1/solution-1?view=code&demo=" +
      key +
      "-v1&step=";
    await expect(link).toHaveAttribute("href", href + "0");
    await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
    await button("Sound").click();
    await expect(button("Sound")).toBeDisabled();
    await expect(
      page.getByText("Audio is unavailable. Playback can continue silently."),
    ).toBeVisible();
    await button("Step forward").click();
    await expect(link).toHaveAttribute("href", href + "1");
    await button("Step back").click();
    await expect(link).toHaveAttribute("href", href + "0");
  }
  expect(errors).toEqual([]);
});

async function disableWebGL(page: Page) {
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype;
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, receiver, args) {
        return String(args[0]).includes("webgl")
          ? null
          : Reflect.apply(target, receiver, args);
      },
    });
  });
}

test("camera controls work with a mouse, keyboard and focus mode", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const view = page.locator('[role="img"]:has(canvas[data-renderer])');
  await expect(view).toBeVisible();
  const reset = page.getByRole("button", { name: "Reset view" });
  await view.press("ArrowRight");
  await expect(reset).toBeVisible();
  await view.press("Home");
  await expect(reset).toHaveCount(0);
  await view.hover();
  await page.mouse.down();
  await page.mouse.move(160, 220, { steps: 5 });
  await page.mouse.up();
  await reset.click();
  await page.getByRole("button", { name: "Focus mode", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Exit focus mode" }),
  ).toBeVisible();
  await view.hover();
  await page.mouse.wheel(0, -100);
  await expect(reset).toBeVisible();
  await view.dblclick();
  await expect(reset).toHaveCount(0);
});

test("stepping in either direction draws intermediate frames", async ({
  page,
}) => {
  await disableWebGL(page);
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await page.getByRole("button", { name: "Tree", exact: true }).click();
  await expect(page.locator('canvas[data-renderer="canvas"]')).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    const context = CanvasRenderingContext2D.prototype;
    context.clearRect = new Proxy(context.clearRect, {
      apply(target, receiver, args) {
        const { dataset } = receiver.canvas;
        if (dataset.renderer === "canvas")
          dataset.paints = String(Number(dataset.paints ?? 0) + 1);
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  const canvas = page.locator('canvas[data-renderer="canvas"]');
  const paints = async () => Number(await canvas.getAttribute("data-paints"));
  for (const name of ["Step forward", "Step back"]) {
    const before = await paints();
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(paints).toBeGreaterThanOrEqual(before + 4);
  }
});

test.describe("touch gestures", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  for (const nativeFullscreen of [true, false]) {
    test(
      "phone rotation keeps focus controls reachable with " +
        (nativeFullscreen ? "native fullscreen" : "CSS fullscreen"),
      async ({ page }) => {
        if (!nativeFullscreen)
          await page.addInitScript(() => {
            Object.defineProperty(document, "fullscreenEnabled", {
              value: false,
            });
          });
        await page.goto("/");
        await dismissCookieBannerIfVisible(page);
        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        await button("Tree").tap();
        await button("Step forward").tap();
        await button("Focus mode").tap();
        const exit = button("Exit focus mode");
        await expect(exit).toBeVisible();
        const frame = page.locator('[data-focus="true"]');
        const code = button("View code");
        await code.tap();
        for (const [width, height] of [
          [320, 568],
          [568, 320],
          [667, 375],
          [844, 390],
          [412, 915],
        ] as const) {
          // Chromium's headless shell refuses to resize a native fullscreen
          // window. The CSS fallback stays open throughout the rotation.
          if (nativeFullscreen) {
            await exit.tap();
            await expect(button("Focus mode")).toBeVisible();
          }
          await page.setViewportSize({ width, height });
          if (nativeFullscreen) await button("Focus mode").tap();
          await expect(frame.locator("pre")).toBeInViewport({ ratio: 0.98 });
          await expect(frame.locator("canvas")).toBeInViewport({ ratio: 0.98 });
          await expect
            .poll(
              () =>
                frame.evaluate((element) =>
                  Array.from(
                    element.querySelectorAll("button,input,select"),
                  ).every((control) => {
                    const rect = control.getBoundingClientRect();
                    return (
                      rect.left >= 0 &&
                      rect.top >= 0 &&
                      rect.right <= innerWidth + 1 &&
                      rect.bottom <= innerHeight + 1 &&
                      rect.height >= 30 &&
                      control.contains(
                        document.elementFromPoint(
                          rect.x + rect.width / 2,
                          rect.y + rect.height / 2,
                        ),
                      )
                    );
                  }),
                ),
              {
                message:
                  "Reachable playback controls at " + width + " × " + height,
              },
            )
            .toBe(true);
          await button("Step back").tap();
          await expect(button("Step back")).toBeDisabled();
          await button("Step forward").tap();
          await expect(frame.locator("strong")).toHaveText("Visiting node 2");
        }
        await code.tap();
        await exit.tap();
        await expect(button("Focus mode")).toBeVisible();
        await expect(page.getByTestId("cta-to-playground")).toHaveAttribute(
          "href",
          /demo=tree-v1&step=1$/,
        );
      },
    );
  }
  test("a phone can orbit, pan, pinch, reset and scroll the page", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Multi-touch input uses Chromium's protocol",
    );
    await disableWebGL(page);
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);
    const canvas = page.locator('canvas[data-renderer="canvas"]');
    await expect(canvas).toBeVisible();
    await canvas.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    const box = (await canvas.boundingBox())!;
    const centerX = box.x + box.width / 2,
      centerY = box.y + box.height / 2;
    const original = await canvas.evaluateHandle(
      (element: HTMLCanvasElement) =>
        element
          .getContext("2d")!
          .getImageData(0, 0, element.width, element.height).data,
    );
    // Browser rasterization can change individual antialiased pixels on readback.
    // Compare the entire frame with a small tolerance in 8-bit channel values.
    const difference = () =>
      canvas.evaluate((element: HTMLCanvasElement, reference) => {
        const pixels = element
          .getContext("2d")!
          .getImageData(0, 0, element.width, element.height).data;
        let total = 0;
        for (let i = 0; i < pixels.length; i++)
          total += Math.abs(pixels[i]! - reference[i]!);
        return total / pixels.length;
      }, original);
    const session = await page.context().newCDPSession(page);
    async function swipe(points: number[][][]) {
      for (const [index, positions] of points.entries()) {
        await session.send("Input.dispatchTouchEvent", {
          type: index === 0 ? "touchStart" : "touchMove",
          touchPoints: positions.map(([dx, dy], id) => ({
            x: centerX + dx!,
            y: centerY + dy!,
            id,
          })),
        });
      }
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    const reset = page.getByRole("button", { name: "Reset view" });
    await swipe([[[0, 0]], [[45, 0]], [[85, 0]]]);
    await expect.poll(difference).toBeGreaterThan(5);
    await page.touchscreen.tap(centerX, centerY);
    await page.touchscreen.tap(centerX, centerY);
    await expect(reset).toHaveCount(0);
    await expect.poll(difference).toBeLessThan(2);
    // The app shell may own the scroll container instead of the window.
    const position = async () => (await canvas.boundingBox())!.y;
    const top = await position();
    for (const gesture of [
      [
        [
          [-50, 0],
          [50, 0],
        ],
        [
          [-50, 25],
          [50, 25],
        ],
        [
          [-50, 50],
          [50, 50],
        ],
      ],
      [
        [
          [-50, 0],
          [50, 0],
        ],
        [
          [-85, 0],
          [85, 0],
        ],
        [
          [-115, 0],
          [115, 0],
        ],
      ],
    ]) {
      await swipe(gesture);
      await expect.poll(difference).toBeGreaterThan(5);
      expect(await position()).toBeCloseTo(top, 0);
      await reset.click();
      await expect(reset).toHaveCount(0);
      await expect.poll(difference).toBeLessThan(2);
    }
    await swipe([[[0, 50]], [[0, 5]], [[0, -45]], [[0, -85]]]);
    await expect.poll(position).toBeLessThan(top - 10);
    await expect(reset).toHaveCount(0);
  });
});

for (const renderer of ["webgl2", "canvas"]) {
  test(
    "a tree swap preserves camera, source and identity on rewind in " +
      renderer,
    async ({ page, browserName }) => {
      test.skip(
        renderer === "webgl2" && browserName !== "chromium",
        "WebGL2 is available on the Chromium CI image",
      );
      if (renderer === "canvas") await disableWebGL(page);
      await page.goto("/");
      await dismissCookieBannerIfVisible(page);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await button("Tree").click();
      const view = page.locator('[role="img"]:has(canvas[data-renderer])');
      const canvas = view.locator("canvas[data-renderer]");
      await expect(canvas).toHaveAttribute("data-renderer", renderer);
      await view.press("ArrowRight");
      await view.press("+");
      await expect(button("Reset view")).toBeVisible();
      for (let i = 0; i < 5; i++) await button("Step forward").click();
      const link = page.getByTestId("cta-to-playground");
      const swap = page.locator("strong:visible");
      const active = page.locator('code[aria-current="step"]');
      await button("View code").click();
      await expect(active).toContainText("node.left = node.right");
      await expect(link).toHaveAttribute("href", /demo=tree-v1&step=5$/);
      await expect(swap).toContainText(/Node 4 swaps 8 and 9/);
      await button("Step forward").click();
      await expect(active).toContainText("invert(node.left)");
      await button("Step back").click();
      await expect(swap).toContainText(/Node 4 swaps 8 and 9/);
      await expect(active).toContainText("node.left = node.right");
      await button("Python").click();
      await expect(active).toContainText("root.left, root.right");
      await expect(link).toHaveAttribute(
        "href",
        /language=python&demo=tree-v1&step=5$/,
      );
      await expect(button("Reset view")).toBeVisible();
      await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
    },
  );
}
