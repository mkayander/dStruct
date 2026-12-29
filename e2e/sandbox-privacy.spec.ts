import { expect, test } from "@playwright/test";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");
test.use({
  storageState: { cookies: [], origins: [] },
  serviceWorkers: "block",
});

const app = "http://localhost:3113";
const runner = "http://127.0.0.1:4174";

// One fresh guest context per language. The markers use only URL-safe
// characters so URL encoding a draft cannot hide them.
for (const language of ["JavaScript", "Python"]) {
  test(
    language + " guest cases stay local after rejecting analytics",
    async ({ context, page }) => {
      const violations: string[] = [];
      let sawRunner = false;
      await context.route(/^https?:/, async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const headers = await request.allHeaders();
        const body = request.postDataBuffer()?.toString() ?? "";
        // Do not write headers or request contents to failure reports.
        if (/markerQ72/i.test(url.href + JSON.stringify(headers) + body))
          violations.push("case data in a network request");
        if (/\/_vercel\/(insights|speed-insights)\//.test(url.pathname))
          violations.push("analytics after refusal");
        if (url.origin === runner) {
          sawRunner = true;
          if (
            "cookie" in headers ||
            "authorization" in headers ||
            url.username ||
            url.password
          )
            violations.push("runner credentials");
        } else if (url.origin !== app) {
          // The existing app shell requests a static icon stylesheet.
          // Block it too. Source markers above are checked even on this URL.
          if (
            url.href !==
              "https://fonts.googleapis.com/icon?family=Material+Icons" ||
            request.method() !== "GET" ||
            request.resourceType() !== "stylesheet"
          )
            violations.push(
              "non-local " + request.resourceType() + " at " + url.origin,
            );
          return route.abort();
        }
        return route.continue();
      });

      await page.goto(app + "/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      const reject = page.getByRole("button", {
        name: /reject non-essential/i,
      });
      await reject.click();
      await expect(reject).toBeHidden();
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await expect(page.locator(".monaco-editor")).toBeVisible();
      await button(language).click();
      await button("Plain text").click();
      const source =
        language === "JavaScript"
          ? 'function sourceMarkerQ72(value) { console.log("consoleMarkerQ72" + readLine()); return "resultMarkerQ72" + value }'
          : 'def sourceMarkerQ72(value):\n    print("consoleMarkerQ72" + input())\n    return "resultMarkerQ72" + value';
      await page.getByLabel("Source code", { exact: true }).fill(source);
      await page
        .getByLabel(/Arguments · JSON/)
        .fill('{"value":"argumentMarkerQ72"}');
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      await page.getByLabel("Standard input").fill("stdinMarkerQ72");
      await page.getByLabel("Your expectation").fill('"expectedMarkerQ72"');
      await button("Run").click();
      await expect(page.locator("output")).toHaveText(
        "Result · resultMarkerQ72argumentMarkerQ72",
        { timeout: 35000 },
      );
      await expect(
        page.getByText("Console", { exact: true }).locator("..").locator("pre"),
      ).toContainText("consoleMarkerQ72stdinMarkerQ72");
      await expect(
        page.getByText("Differs from your expectation"),
      ).toBeVisible();

      const key =
        "dstruct:draft:v1:" +
        JSON.stringify([null, "sandbox", language.toLowerCase()]);
      const draft = () => page.evaluate((id) => localStorage.getItem(id), key);
      expect(await draft()).toBeNull();
      await button("Save on this device").click();
      await expect(page.getByText("Draft saved on this device.")).toBeVisible();
      expect(await draft()).toContain("expectedMarkerQ72");
      // Include pagehide beacons in the observation window.
      await page.goto("about:blank");
      await context.unrouteAll({ behavior: "wait" });
      expect(sawRunner).toBe(true);
      expect(await context.cookies(runner)).toHaveLength(0);
      expect(violations).toEqual([]);
    },
  );
}

test("Home shows the local entry only on the runner's allowed parent", async ({
  page,
}) => {
  const entry = page.getByRole("link", { name: /Open sandbox/ });
  await page.goto("http://127.0.0.1:3113/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(entry).toHaveCount(0);
  await page.goto(app + "/");
  await expect(entry).toHaveAttribute("href", "/playground?view=sandbox");
});
