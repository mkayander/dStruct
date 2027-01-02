import { expect, test } from "@playwright/test";
import { stat } from "node:fs/promises";
import path from "node:path";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

for (const [width, height] of [
  [390, 844],
  [1212, 799],
  [1440, 920],
] as const) {
  test(
    "Home structure and transfer measurements at " + width,
    async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(() => {
        const measurements = { lcp: 0, cls: 0, longTasks: 0 };
        Object.assign(window, { measurements });
        for (const type of [
          "largest-contentful-paint",
          "layout-shift",
          "longtask",
        ]) {
          if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (type === "largest-contentful-paint")
                measurements.lcp = entry.startTime;
              if (type === "longtask") measurements.longTasks++;
              if (
                type === "layout-shift" &&
                "hadRecentInput" in entry &&
                !entry.hadRecentInput &&
                "value" in entry
              )
                measurements.cls += Number(entry.value);
            }
          }).observe({ type, buffered: true });
        }
      });
      const failures: string[] = [];
      page.on("pageerror", (error) => failures.push(error.name));
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await dismissCookieBannerIfVisible(page);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("canvas[data-renderer]")).toHaveCount(1, {
        timeout: 15000,
      });
      const result = await page.evaluate(() => {
        const all = performance.getEntriesByType(
          "resource",
        ) as PerformanceResourceTiming[];
        return {
          ...Reflect.get(window, "measurements"),
          width: document.documentElement.scrollWidth,
          renderer: document
            .querySelector("canvas[data-renderer]")
            ?.getAttribute("data-renderer"),
          scripts: all
            .filter((item) => item.name.includes(".js"))
            .reduce((sum, item) => sum + item.transferSize, 0),
          editorAssets: all.filter((item) =>
            /monaco|pyodide|codeExec\.worker/i.test(item.name),
          ).length,
          analytics: all.filter((item) =>
            /\/_vercel\/(insights|speed-insights)\//.test(item.name),
          ).length,
        };
      });
      await info.attach("home-metrics", {
        body: JSON.stringify(result),
        contentType: "application/json",
      });
      expect(result.width).toBeLessThanOrEqual(width);
      // Local production transfer includes the single visible stage. Avoid
      // applying a local compression budget to dev or provider-injected scripts.
      if (
        new URL(page.url()).hostname === "127.0.0.1" &&
        !process.env.DSTRUCT_LEGACY_SHELL &&
        !process.env.DSTRUCT_LEGACY_HOME &&
        process.env.DSTRUCT_CHECK_HOME_BUDGET === "1"
      ) {
        expect(result.scripts).toBeLessThan(450000);
      }
      expect(result.editorAssets).toBe(0);
      expect(result.analytics).toBe(0);
      expect(failures).toEqual([]);
      for (const name of ["scene-0.webp", "scene-1.webp", "scene-2.webp"]) {
        expect(
          (await stat(path.join("public/studio", name))).size,
        ).toBeLessThan(150000);
      }
    },
  );
}
