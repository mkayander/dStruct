import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(
  process.env.DSTRUCT_LOCAL_RUNNER !== "1",
  "Only run with the two loopback origins",
);

test.beforeEach(async ({ page }) => {
  await page.goto("http://localhost:3113/sandbox-local");
  await expect(
    page.getByRole("heading", { name: "Trace your code" }),
  ).toBeVisible();
  await dismissCookieBannerIfVisible(page);
});

for (const name of ["JavaScript", "Python"]) {
  test(
    name + " runs a real sort, steps, and clears results on edits",
    async ({ page }) => {
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(page.locator("output")).toHaveText(
        "Result · [1, 2, 4, 5, 8]",
        { timeout: 30000 },
      );
      await expect(page.locator("section canvas")).toBeVisible();
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.locator("pre").first()).toContainText("Line");
      await page.getByRole("button", { name: "3D" }).click();
      await expect(page.locator("section canvas")).toHaveCount(0);
      await page.getByLabel("Arguments").fill("bad");
      await expect(page.locator("output")).toBeEmpty();
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(page.locator("output")).toContainText("JSON array");
      await expect(
        page.locator('iframe[title="Isolated execution"]'),
      ).toHaveCount(0);
    },
  );
}
test("stop, scripts, output limit and rerun", async ({ page }) => {
  const source = page.getByLabel("Source code");
  const run = page.getByRole("button", { name: "Run", exact: true });
  await page.getByLabel("Entry point").fill("");
  await source.fill("while (true) {}");
  await run.click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("output")).toHaveText("Stopped");
  await source.fill("for (let i=0;i<500;i++){ console.log(i) }");
  await run.click();
  await expect(page.locator("output")).toContainText("First 256");
  await source.fill("function double(x){ return x*2 }");
  await page.getByLabel("Entry point").fill("double");
  await page.getByLabel("Arguments").fill("[13]");
  await run.click();
  await expect(page.locator("output")).toHaveText("Result · 26");
});

test("maps custom graph fields, shows costs and undoes the view without rerunning", async ({
  page,
}) => {
  await page.getByLabel("Entry point").fill("walk");
  await page
    .getByLabel("Source code")
    .fill("function walk(stops) { return stops.length; }");
  await page.getByLabel("Arguments").fill(
    JSON.stringify([
      [
        { key: "A", links: [{ to: "B", cost: 0 }] },
        { key: "B", links: [] },
      ],
    ]),
  );
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("output")).toHaveText("Result · 2");
  await page.getByText("Map records to a graph").click();
  await page.getByLabel("Weight").selectOption("cost");
  await expect(page.getByText("A → B · 0")).toBeVisible();
  await expect(page.locator("section canvas")).toBeVisible();
  await page.getByRole("button", { name: "Undo mapping" }).click();
  await expect(page.locator("section canvas")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("Result · 2");
});

test("failed Python bootstrap preserves the draft and a retry starts cleanly", async ({
  page,
}) => {
  const source = page.getByLabel("Source code");
  const run = page.getByRole("button", { name: "Run", exact: true });
  const result = page.locator("output");
  const frame = page.locator('iframe[title="Isolated execution"]');
  await page.getByRole("button", { name: "Python", exact: true }).click();
  const draft = "def total(values):\n    return sum(values)";
  await source.fill(draft);
  await page.getByLabel("Entry point").fill("total");
  await page.getByLabel("Arguments").fill("[[12,30]]");
  await page.route(
    "http://127.0.0.1:4174/**/pyodide-lock.json",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await run.click();
  await expect(result).toContainText("Runtime unavailable", { timeout: 15000 });
  await expect(frame).toHaveCount(0);
  await expect(run).toBeEnabled();
  await expect(page.getByRole("slider", { name: "Step" })).toBeDisabled();
  await page.getByRole("button", { name: "JavaScript", exact: true }).click();
  await expect(source).toHaveValue(/^function sort/);
  await page.getByRole("button", { name: "Python", exact: true }).click();
  await expect(source).toHaveValue(draft);
  await expect(page.getByLabel("Entry point")).toHaveValue("total");
  await expect(page.getByLabel("Arguments")).toHaveValue("[[12,30]]");
  await run.click();
  await expect(result).toHaveText("Result · 42", { timeout: 30000 });
  await expect(frame).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Step" })).toBeEnabled();
});
