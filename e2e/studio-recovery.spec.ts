import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.use({ reducedMotion: "reduce" });

test("a phone without WebGL or audio can still step through all scenes and open the correct code", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype;
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, receiver, args) {
        return String(args[0]).includes("webgl")
          ? null
          : Reflect.apply(target, receiver, args);
      },
    });
    Reflect.set(window, "AudioContext", undefined);
  });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const link = page.getByTestId("cta-to-playground");
  const surface = page.locator('canvas[data-renderer="canvas"]');
  for (const [name, slug, key] of [
    ["Quick sort", "quick-sort", "sort"],
    ["Invert tree", "invert-tree", "tree"],
    ["Maze BFS", "maze-bfs", "maze"],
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
    await button("Step forward").click();
    await expect(link).toHaveAttribute("href", href + "1");
    await button("Step back").click();
    await expect(link).toHaveAttribute("href", href + "0");
  }
  expect(errors).toEqual([]);
});
