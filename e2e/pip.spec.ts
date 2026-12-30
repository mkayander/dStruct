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

test("maze progression survives reload and checks both water boundaries", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Draw").click();
  for (const [index, path] of [
    "0,1,2,7,12,17,22,23,24",
    "0,5,10,15,16,17,18,19,24",
    "",
    "0,1,7,13,19,24",
    "0,5,10,15,20,21,22,23,24",
  ].entries()) {
    if (index) await button("Draw").click();
    await page.getByLabel("Cell IDs").fill(path);
    await button("Test route").click();
    await button("Try next board").click();
  }
  for (const [label, target] of [
    ["time", 16],
    ["day", 7],
  ] as const) {
    await button("Timeline").click();
    const slider = page.getByLabel("Water timeline");
    await slider.press("Home");
    for (let i = 0; i < target; i++) await slider.press("ArrowRight");
    await slider.press("ArrowRight");
    await button("Check " + label + " " + (target + 1)).click();
    await expect(page.getByText(/One possible route/)).toHaveCount(0);
    await slider.press("ArrowLeft");
    await button("Check " + label + " " + target).click();
    await expect(page.getByText(/One possible route/).first()).toBeVisible();
    if (label === "time") await button("Try next board").click();
  }
  await expect(page.getByText(/World complete/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("MAZE · 8/8")).toBeVisible();
  await expect(page.getByLabel("Water timeline")).toHaveValue("7");
});
