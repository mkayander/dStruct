// Run against an isolated next start build. Never point this at a public site.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const port = Number(process.argv[2]);
assert(Number.isInteger(port) && port > 0 && port <= 65535);
const origin = "http://127.0.0.1:" + port;
const browser = await chromium.launch();
const samples = {};
function add(group, data) {
  for (const [name, value] of Object.entries(data)) {
    const key = group + "." + name;
    (samples[key] ??= []).push(value);
  }
}
try {
  console.log("Chromium", browser.version());
  for (const width of [390, 1440]) {
    for (let i = 0; i < 5; i++) {
      if (process.argv[3] === "--editor") {
        const viewport = { width, height: width === 390 ? 844 : 920 };
        const home = await browser.newPage({ viewport });
        await home.goto(origin);
        await home
          .getByRole("button", { name: /reject non-essential/i })
          .click();
        await home.getByRole("button", { name: "Tree", exact: true }).click();
        await home.getByRole("button", { name: "Step forward" }).click();
        const link = home
          .getByRole("link", { name: /Edit this example/ })
          .first();
        const destination = new URL(await link.getAttribute("href"), origin);
        assert.equal(destination.origin, origin);
        assert.equal(destination.searchParams.get("step"), "1");
        assert.equal(destination.searchParams.get("demo"), "tree-v1");
        const editorReady = async (target, label, start) => {
          await target
            .getByTestId("playground-monaco-editor")
            .locator("visible=true")
            .first()
            .waitFor();
          await target
            .locator("strong:visible")
            .filter({ hasText: /^Visiting node 2$/ })
            .first()
            .waitFor();
          add(width + "/" + label, {
            shellAndStepMs: performance.now() - start,
          });
          await target.context().close();
        };
        let start = performance.now();
        await link.click();
        await editorReady(home, "edit", start);
        const direct = await browser.newPage({ viewport });
        start = performance.now();
        await direct.goto(destination.href, { waitUntil: "commit" });
        await editorReady(direct, "direct", start);
        console.log(width, i + 1);
        continue;
      }
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 920 },
      });
      await page.addInitScript(() => {
        const stats = { lcp: 0, cls: 0, longTasks: 0, commits: 0 };
        window.profileStats = stats;
        // Count commits in production React without altering the shipped build.
        window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
          supportsFiber: true,
          inject: () => 1,
          onCommitFiberRoot: () => stats.commits++,
          onCommitFiberUnmount: () => {},
          onPostCommitFiberRoot: () => {},
        };
        for (const type of [
          "largest-contentful-paint",
          "layout-shift",
          "longtask",
        ]) {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (type === "largest-contentful-paint")
                stats.lcp = entry.startTime;
              if (type === "layout-shift" && !entry.hadRecentInput)
                stats.cls += entry.value;
              if (type === "longtask") stats.longTasks++;
            }
          }).observe({ type, buffered: true });
        }
      });
      const stage = page.locator("canvas[data-renderer]");
      if (process.argv[3] === "--idle") {
        await page.goto(origin);
        await page
          .getByRole("button", { name: /reject non-essential/i })
          .click();
        const session = await page.context().newCDPSession(page);
        for (const name of ["Tree", "Maze", "Tree", "Sorting", "Tree"]) {
          await page.getByRole("button", { name, exact: true }).click();
          await stage.waitFor();
          await page.getByRole("button", { name: "Step forward" }).click();
          await page.getByRole("button", { name: "Step back" }).click();
          await stage.evaluate((canvas) => {
            window.canvases ??= [];
            window.canvases.push(new WeakRef(canvas));
          });
        }
        await page.waitForTimeout(1000);
        const initial = await page.evaluate(() => window.profileStats.commits);
        assert(initial > 0);
        await page.waitForTimeout(2000);
        const commits = await page.evaluate(() => window.profileStats.commits);
        await session.send("HeapProfiler.collectGarbage");
        const retained = await page.evaluate(
          () =>
            new Set(
              window.canvases
                .map((ref) => ref.deref())
                .filter((node) => node && !node.isConnected),
            ).size,
        );
        assert.equal(await stage.count(), 1);
        add(width + "/idle", { commits: commits - initial, retained });
        await session.detach();
        await page.context().close();
        console.log(width, i + 1);
        continue;
      }
      for (const path of ["/", "/es"]) {
        for (const visit of ["cold", "repeat"]) {
          await page.goto(origin + path);
          await stage.waitFor();
          await page.waitForTimeout(1000);
          const reading = await page.evaluate(() => {
            const assets = performance
              .getEntriesByType("resource")
              .filter(
                (entry) => new URL(entry.name).origin === location.origin,
              );
            const bytes = (ext) =>
              assets
                .filter((entry) => new URL(entry.name).pathname.endsWith(ext))
                .reduce((total, entry) => total + entry.transferSize, 0);
            return {
              ...window.profileStats,
              js: bytes(".js"),
              css: bytes(".css"),
            };
          });
          assert(reading.commits > 0 && reading.lcp > 0);
          add(width + path + visit, reading);
        }
        if (path === "/") {
          await page
            .getByRole("button", { name: /reject non-essential/i })
            .click();
          await page.getByRole("button", { name: "Tree", exact: true }).click();
          await page
            .locator("select:visible")
            .filter({ has: page.locator('option[value="1.5"]') })
            .selectOption("1");
          await page.locator('button[data-primary="true"]:visible').click();
          const run = await page.evaluate(async () => {
            const initial = { ...window.profileStats };
            const start = performance.now();
            const durations = [];
            let previous = start;
            while (previous - start < 10000) {
              const time = await new Promise((resolve) =>
                requestAnimationFrame(resolve),
              );
              if (time > previous) durations.push(time - previous);
              previous = time;
            }
            durations.sort((first, second) => first - second);
            return {
              frames: durations.length,
              p95: durations[Math.floor(durations.length * 0.95)],
              commits: window.profileStats.commits - initial.commits,
              longTasks: window.profileStats.longTasks - initial.longTasks,
            };
          });
          add(width + "/play", run);
          await page
            .getByRole("contentinfo")
            .getByRole("link", { name: /privacy policy/i })
            .click();
          await page.waitForURL(/\/privacy/);
          const start = performance.now();
          await page.goBack();
          await stage.waitFor();
          add(width + "/return", { ms: performance.now() - start });
          // Spanish visits use a fresh HTTP cache as well.
          const session = await page.context().newCDPSession(page);
          await session.send("Network.clearBrowserCache");
          await session.detach();
        }
      }
      await page.context().close();
      console.log(width, i + 1);
    }
  }
  for (const [key, values] of Object.entries(samples)) {
    values.sort((first, second) => first - second);
    console.log(
      key,
      ...[values[2], values[0], values[4]].map((value) =>
        Number(value.toFixed(4)),
      ),
    );
  }
} finally {
  await browser.close();
}
