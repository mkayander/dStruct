import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

test("Local cases share code and compare only the selected run", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const advanced = page.getByText("Inputs, limits and runtime", {
    exact: true,
  });
  const source = page.getByLabel("Source code", { exact: true });
  const args = page.getByLabel(/Arguments · JSON/);
  const expected = page.getByLabel("Your expectation");
  const which = page.getByLabel("Input case", { exact: true });
  const output = page.locator("output");
  const code = "function double(value) { return value * 2 }";
  await page.goto("http://localhost:3113/playground?view=sandbox", {
    waitUntil: "domcontentloaded",
  });
  await dismissCookieBannerIfVisible(page);
  await button("Plain text").click();
  await source.fill(code);
  await args.fill("[2]");
  await expect(expected).toBeHidden();
  await advanced.click();
  await expected.fill("4");
  await button("Duplicate case").click();
  await expect(which).toHaveValue("1");
  await args.fill("[3]");
  await button("Run").click();
  await expect(output).toHaveText("Result · 6", { timeout: 30000 });
  await expect(page.getByText("Differs from your expectation")).toBeVisible();
  await which.selectOption("0");
  await expect(output).toBeEmpty();
  await expect(page.getByText("Differs from your expectation")).toHaveCount(0);
  await expect(args).toHaveValue("[2]");
  await button("Run").click();
  await expect(output).toHaveText("Result · 4");
  await expect(page.getByText("Matches your expectation")).toBeVisible();
  await button("Save on this device").click();
  await expect(page.getByText("Draft saved on this device.")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("Plain text").click();
  await expect(source).toHaveValue(code);
  await expect(output).toBeEmpty();
  await advanced.click();
  await expect(which).toHaveValue("0");
  await which.selectOption("1");
  await expect(args).toHaveValue("[3]");
  await expect(expected).toHaveValue("4");
  await expect(page.locator('iframe[title="Isolated execution"]')).toHaveCount(
    0,
  );
});
