import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

for (const example of [
  {
    language: "JavaScript",
    source: `function locate(lo, hi) {
  let attempts = 0
  while (lo < hi && attempts < 4) {
    const mid = (lo + hi) >> 1
    lo = mid
    attempts++
  }
  return lo
}`,
  },
  {
    language: "Python",
    source: `def locate(lo, hi):
    attempts = 0
    while lo < hi and attempts < 4:
        mid = (lo + hi) // 2
        lo = mid
        attempts += 1
    return lo`,
  },
])
  for (const mobile of [false, true])
    test(
      example.language +
        " · grouped playback and observed visits · " +
        (mobile ? "phone" : "desktop"),
      async ({ page }) => {
        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        if (mobile) {
          await page.setViewportSize({ width: 360, height: 800 });
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.addInitScript(() => {
            HTMLCanvasElement.prototype.getContext = new Proxy(
              HTMLCanvasElement.prototype.getContext,
              {
                apply(target, receiver, args) {
                  return args[0] === "webgl2"
                    ? null
                    : Reflect.apply(target, receiver, args);
                },
              },
            );
          });
        }
        let starts = 0;
        page.on("request", (request) => {
          if (request.url() === "http://127.0.0.1:4174/") starts++;
        });
        await page.goto("http://localhost:3113/playground?view=sandbox", {
          waitUntil: "domcontentloaded",
        });
        await dismissCookieBannerIfVisible(page);
        await button(example.language).click();
        await button("Plain text").click();
        const source = page.getByLabel("Source code", { exact: true });
        const input = page.getByLabel(/Arguments · JSON/);
        const output = page.locator("output");
        const slider = page.getByRole("slider", { name: "Step" });
        const stage = page.locator("[data-observed-cursor]");
        const line = page.locator("[data-source-line]");
        await source.fill(example.source);
        await input.fill("[14,15]");
        await button("Run").click();
        await expect(output).toHaveText("Result · 14", { timeout: 35000 });
        await expect(
          page.getByText("lo stayed at 14 and hi at 15 for three visits."),
        ).toBeVisible();
        const runs = starts;
        const count = Number(await slider.getAttribute("max")) + 1;
        await slider.press("Home");
        await button("Play").click();
        await button("Details").press("Enter");
        await expect(button("Play")).toBeVisible();
        const rawCount = Number(await slider.getAttribute("max")) + 1;
        expect(rawCount).toBeGreaterThan(count);
        await slider.press("ArrowRight");
        await slider.press("ArrowRight");
        const index = await slider.inputValue();
        const current = await line.innerText();
        await expect(stage).toHaveAttribute("data-observed-cursor", index);
        await button("Steps").press("Space");
        await expect(stage).toHaveAttribute("data-observed-cursor", index);
        await expect(line).toHaveText(current);
        await button("Details").click();
        await expect(slider).toHaveValue(index);
        await button("Previous").click();
        await expect(slider).toHaveValue(String(Number(index) - 1));
        await button("Next").click();
        await expect(slider).toHaveValue(index);
        await button("Check visits").press("Enter");
        await expect(line).toHaveAttribute("data-source-line", "4");
        await expect(page.locator("aside pre")).toContainText("while");
        const first = await slider.inputValue();
        await button("Next visit").press("Space");
        await expect(slider).not.toHaveValue(first);
        await button("Previous visit").click();
        await expect(slider).toHaveValue(first);
        await button("Return to my step").click();
        await expect(slider).toHaveValue(index);
        await button("Dismiss observation").press("Enter");
        await expect(button("Check visits")).toHaveCount(0);
        await expect(output).toHaveText("Result · 14");
        expect(starts).toBe(runs);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        ).toBeLessThanOrEqual(1);
        if (mobile) await button("Code").click();
        await expect(input).toHaveValue("[14,15]");
        await source.fill(example.source.replace("lo = mid", "lo = mid + 1"));
        await expect(output).toBeEmpty();
        await button("Run").click();
        await expect(output).toHaveText("Result · 15", { timeout: 35000 });
        await expect(button("Steps")).toHaveAttribute("aria-pressed", "true");
        await expect(button("Check visits")).toHaveCount(0);
      },
    );
