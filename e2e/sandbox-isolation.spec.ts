import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

const app = "http://localhost:3113";
const runner = "http://127.0.0.1:4174";

test("only the local sandbox document delegates isolation to its runner", async ({
  page,
  request,
  browserName,
}) => {
  for (const url of [
    app + "/",
    app + "/playground",
    app + "/playground?view=sandbox&view=pip",
    "http://127.0.0.1:3113" + "/playground?view=sandbox",
  ]) {
    const response = await request.get(url);
    expect(response.headers()["cross-origin-opener-policy"]).toBeUndefined();
  }
  await page.goto(app + "/");
  await dismissCookieBannerIfVisible(page);
  const response = page.waitForResponse(
    (item) =>
      item.request().isNavigationRequest() &&
      item.url() === app + "/playground?view=sandbox",
  );
  await page.getByRole("link", { name: /Open sandbox/ }).click();
  const headers = (await response).headers();
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["cross-origin-embedder-policy"]).toBe("require-corp");
  expect(headers["permissions-policy"]).toBe(
    'cross-origin-isolated=(self "' + runner + '")',
  );
  await page.evaluate(() => {
    window.addEventListener("message", (event) => {
      if (
        event.origin === "http://127.0.0.1:4174" &&
        event.data?.type === "ready"
      )
        document.body.dataset.interruptible = String(event.data.interruptible);
    });
  });
  await page.getByText("Inputs, limits and runtime", { exact: true }).click();
  await page.getByRole("button", { name: "Prepare next run" }).click();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible({
    timeout: 20000,
  });
  // Firefox can hide a cross-site subframe from the automation API.
  const iframe = page.locator('iframe[title="Isolated execution"]');
  await expect(iframe).toHaveAttribute("src", runner + "/#javascript");
  await expect(page.locator("body")).toHaveAttribute(
    "data-interruptible",
    "true",
  );
  if (browserName === "chromium") {
    const body = iframe.contentFrame().locator("body");
    expect(await body.evaluate(() => location.origin)).toBe(runner);
    expect(await body.evaluate(() => crossOriginIsolated)).toBe(true);
    expect(
      await page
        .workers()
        .find((worker) => worker.url().startsWith(runner + "/"))
        ?.evaluate(() => crossOriginIsolated),
    ).toBe(true);
  }
  await expect(page.locator("main output")).toBeEmpty();
});

for (const language of ["javascript", "python"]) {
  test(
    language +
      " releases a busy isolated worker before Chromium's delayed termination",
    async ({ page, browserName }) => {
      test.skip(
        browserName !== "chromium",
        "Chromium worker lifecycle regression",
      );
      await page.addInitScript((preferred) => {
        if (location.origin === "http://localhost:3113")
          localStorage.setItem("dstruct:studio-language", preferred);
      }, language);
      await page.goto(app + "/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await dismissCookieBannerIfVisible(page);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await button("Plain text").click();
      await page
        .getByLabel("Source code", { exact: true })
        .fill(
          language === "python"
            ? "def loop():\n    count=0\n    while True: count+=1"
            : "function loop(){ let count=0; while(true) count++ }",
        );
      await page.getByLabel(/Arguments · JSON/).fill("[]");
      const started = page.waitForEvent(
        "worker",
        (worker) => worker.url() === runner + "/" + language + ".js",
      );
      await button("Run").click();
      const worker = await started;
      await page.waitForFunction(
        () => performance.getEntriesByName("sandbox-first-batch").length > 0,
      );
      // Compare worker lifetime, not just the immediately cleared UI. The
      // old termination path ran for ~2 seconds after this same click.
      // Start the bound at click dispatch. Playwright actionability checks
      // and scrolling can take longer than shutdown on a loaded machine.
      const stop = button("Stop");
      await stop.evaluate((element) => {
        element.addEventListener(
          "click",
          () => performance.mark("busy-stop-click"),
          {
            once: true,
            capture: true,
          },
        );
      });
      const closed = worker.waitForEvent("close").then(() => Date.now());
      const [closedAt] = await Promise.all([closed, stop.click()]);
      const clickedAt = await page.evaluate(
        () =>
          performance.timeOrigin +
          performance.getEntriesByName("busy-stop-click")[0]!.startTime,
      );
      expect(closedAt - clickedAt).toBeGreaterThanOrEqual(-1);
      expect(closedAt - clickedAt).toBeLessThan(1500);
      await expect(page.locator("main output")).toHaveText("Stopped");
      await expect(
        page.locator('iframe[title="Isolated execution"]'),
      ).toHaveCount(0);
      await page
        .getByLabel("Source code", { exact: true })
        .fill(
          language === "python"
            ? "def loop(): return 42"
            : "function loop(){return 42}",
        );
      await button("Run").click();
      await expect(page.locator("main output")).toHaveText("Result · 42", {
        timeout: 30000,
      });
    },
  );
}
