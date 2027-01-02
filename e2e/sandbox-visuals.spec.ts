import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

const hosted = process.env.DSTRUCT_HOSTED_VISUALS === "1";
const app = hosted ? "https://dstruct.pro" : "http://localhost:3113";
const runner = hosted
  ? "https://dstruct-runner.vercel.app/"
  : "http://127.0.0.1:4174/";

test.skip(
  !hosted && process.env.DSTRUCT_LOCAL_RUNNER !== "1",
  "Two local origins required",
);

for (const fallback of [false, true]) {
  test(
    (fallback ? "Mobile Canvas" : "Desktop") +
      " maps an unfamiliar matrix without replaying the guest",
    async ({ page }) => {
      if (fallback) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript(() => {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = new Proxy(original, {
            apply(target, receiver, args) {
              return args[0] === "webgl2"
                ? null
                : Reflect.apply(target, receiver, args);
            },
          });
        });
      }
      let starts = 0;
      page.on("request", (request) => {
        if (request.url() === runner) starts++;
      });
      await page.goto(app + "/playground?view=sandbox");
      await dismissCookieBannerIfVisible(page);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const stage = page.locator("[data-observed-cursor]");
      const slider = page.getByRole("slider", { name: "Step", exact: true });
      const canvas = stage.locator("canvas");
      await button("Plain text").click();
      await page
        .getByLabel("Source code", { exact: true })
        .fill(
          "function reroute(edges){ edges[0][2] = 0; edges[1][2]++; return edges[1][2]; }",
        );
      await page
        .getByLabel("Arguments · JSON array")
        .fill("[[[0,1,7],[1,2,2],[0,2,10]]]");
      await button("Run").click();
      await expect(page.locator("main output")).toHaveText("Result · 3", {
        timeout: 30000,
      });
      await expect(stage).toHaveAttribute("data-kind", "matrix");
      const index = await slider.inputValue();
      await expect(canvas).toHaveAttribute("data-rendered-cursor", index);
      if (fallback)
        await expect(canvas).toHaveAttribute("data-renderer", "canvas");
      else if (hosted || process.env.DSTRUCT_EXPECT_WEBGL === "1")
        await expect(canvas).toHaveAttribute("data-renderer", "webgl2");
      const choose = page.getByLabel("View as");
      await choose.selectOption("edges");
      await expect(stage).toHaveAttribute("data-kind", "graph");
      await expect(canvas).toHaveCount(1);
      await stage.getByRole("img").press("ArrowLeft");
      await expect(button("Reset view")).toBeVisible();
      await button("3D").click();
      await expect(canvas).toHaveCount(0);
      await expect(stage).toContainText("[0, 1, 0]");
      await button("3D").click();
      await expect(canvas).toBeVisible();
      await button("Reset view type").click();
      await expect(stage).toHaveAttribute("data-kind", "matrix");
      await expect(slider).toHaveValue(index);
      await button("Next").click();
      await expect(canvas).toHaveAttribute(
        "data-rendered-cursor",
        String(Number(index) + 1),
      );
      await button("Previous").click();
      await expect(canvas).toHaveAttribute("data-rendered-cursor", index);
      await expect(
        page.locator('iframe[title="Isolated execution"]'),
      ).toHaveCount(0);
      expect(starts).toBe(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    },
  );
}
