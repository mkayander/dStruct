import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test("Pip accepts alternate rescues, explains a collision and reverses without running code", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await action("Commands").click();
  await page
    .getByLabel("Movement commands")
    .fill("right(2)\ndown(4)\nright(2)");
  await action("Run moves").click();
  await expect(page.getByText(/Both goals complete/)).toBeVisible();
  await action("Draw").click();
  const field = page.getByLabel("Cell IDs");
  async function testPath(value: string) {
    await field.fill(value);
    await action("Test route").click();
  }
  await testPath("0,1,6");
  await expect(page.getByText(/is a wall/)).toBeVisible();
  await testPath("0,1,2,3,4,9,8,13,12,17,22,23,24");
  await action("Try 8 moves").click();
  await expect(field).toHaveValue("0,1,2,3,4,9,8,13,12,17,22,23,24");
  for (const path of ["0,1,2,7,12,17,22,23,24", "0,5,10,11,12,17,22,23,24"]) {
    await testPath(path);
    await expect(page.getByText(/Both goals complete/)).toBeVisible();
  }
  await action("Step back").click();
  await expect(page.getByLabel("Route position")).toHaveValue("7");
  await action("Step forward").click();
  await action("Try next board").click();
  await expect(page.getByLabel("Board", { exact: true })).toHaveValue("1");
  await expect(page.getByText(/Both goals complete/)).toHaveCount(0);
});
