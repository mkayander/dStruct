// Production build on loopback with synthetic data. Never load a personal profile.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";

const port = Number(process.argv[2]);
assert(Number.isInteger(port) && port > 0 && port <= 65535);
const home = "http://127.0.0.1:" + port + "/";
const browser = await chromium.launch();
try {
  for (const renderer of ["webgl2", "canvas"]) {
    for (const width of [1212, 390]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 799 },
        reducedMotion: "reduce",
      });
      if (renderer === "canvas")
        await page.addInitScript(() => {
          const target = HTMLCanvasElement.prototype;
          target.getContext = new Proxy(target.getContext, {
            apply(method, owner, args) {
              return String(args[0]).includes("webgl")
                ? null
                : Reflect.apply(method, owner, args);
            },
          });
        });
      const button = (name) => page.getByRole("button", { name, exact: true });
      const capture = async (tag) => {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path:
            "dumps/continuity/" + renderer + "-" + width + "-" + tag + ".png",
        });
      };
      const canvas = page.locator("canvas[data-renderer]");
      await page.goto(home);
      await page.getByRole("button", { name: /reject non-essential/i }).click();
      await expect(canvas).toHaveAttribute("data-renderer", renderer);
      await page.evaluate(() => window.scrollTo(0, 0));
      await capture("home");
      const link = page.getByTestId("cta-to-playground");
      for (const [name, locator] of [
        ["Pip", page.getByRole("link", { name: /Help Pip escape/ })],
        ["Code", button("View code")],
        ["Play", button("Play")],
        ["Forward", button("Step forward")],
        ["Progress", page.locator("main input[type=range]").first()],
        ["Operation", page.locator("strong:visible").first()],
        ["Edit", link],
      ]) {
        await expect(locator).toBeInViewport({ ratio: 0.99 });
        console.log(renderer, width, name, await locator.boundingBox());
      }
      await button("Step forward").click();
      await button("View code").press("Enter");
      const line = page.locator("code[aria-current=step]");
      await expect(line).toBeInViewport();
      await capture("code");
      await button("Focus mode").click();
      await expect(button("Exit focus mode")).toBeVisible();
      await expect(
        page.getByText("Swapping 38 and 31", { exact: true }).first(),
      ).toBeVisible();
      await capture("focus");
      await button("Exit focus mode").click();
      await expect(link).toHaveAttribute("href", /demo=sort-v1&step=1$/);
      await link.click();
      await page
        .locator(".monaco-editor .view-lines:visible")
        .first()
        .waitFor();
      if (width === 390)
        await page.getByRole("tab", { name: "Results", exact: true }).click();
      await expect(page.locator("[data-preview] canvas")).toHaveAttribute(
        "data-renderer",
        renderer,
      );
      await expect(page.locator("[data-preview]")).toContainText(
        "Swapping 38 and 31",
      );
      await capture("editor");
      await page.goto(home + "playground?view=pip");
      await page
        .getByTestId("pip-editor")
        .locator(".view-lines:visible")
        .first()
        .waitFor();
      await expect(
        page.getByRole("heading", { name: "Help Pip escape" }),
      ).toBeVisible();
      await expect(
        page.getByText(/Reach the gold beacon at 24/).first(),
      ).toBeVisible();
      await capture("pip");
      await page.close();
    }
  }
} finally {
  await browser.close();
}
