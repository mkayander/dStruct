import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test("one stage plays a weighted route, reverses a proposal and recovers after editing", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Graph", exact: true }).click();
  await page.getByRole("button", { name: "Dijkstra" }).click();
  const trigger = page.getByRole("button", { name: "Edit graph" });
  await trigger.click();
  const viewer = page.getByRole("dialog", { name: "Graph lab" });
  await expect(viewer.locator("canvas")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(1);
  const step = viewer.getByRole("slider");
  await step.press("End");
  await expect(viewer.locator("strong")).toContainText("Cost 6");
  await step.press("ArrowLeft");
  await expect(viewer.locator("output")).toContainText("beats 10");
  await step.press("ArrowLeft");
  await expect(viewer.getByText(/Tentative cost/)).toContainText("T 10");
  const roads = viewer.getByRole("textbox", { name: /Roads/ });
  const input = await roads.inputValue();
  const search = viewer.getByRole("button", { name: "Run search" });
  await roads.fill(input.replace("A T 9", "A T -3"));
  await search.click();
  await expect(viewer.getByRole("alert")).toBeVisible();
  await expect(viewer.locator("canvas")).toHaveCount(0);
  await roads.fill(input.replace("A T 9", "A T 3"));
  await search.click();
  await expect(step).toHaveValue("0");
  await step.press("End");
  await expect(viewer.locator("strong")).toContainText("Cost 4");
  await viewer.getByRole("button", { name: "Undo" }).click();
  await step.press("End");
  await expect(viewer.locator("strong")).toContainText("Cost 6");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
  await expect(page.locator("canvas")).toHaveCount(1);
});

test("phone graph preview opens a single interactive stage and preserves the step across views", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const tab = button("Graph");
  await tab.scrollIntoViewIfNeeded();
  await expect(tab.locator("img")).toHaveJSProperty("complete", true);
  expect(
    await tab
      .locator("img")
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(68);
  await tab.click();
  const viewer = page.getByRole("region", { name: "Graph lab" });
  const canvas = viewer.locator("canvas[data-renderer]");
  await expect(canvas).toBeVisible();
  expect((await canvas.boundingBox())!.width).toBeGreaterThan(310);
  await viewer
    .getByRole("combobox", { name: "Playback speed" })
    .selectOption("2");
  await button("Next graph step").click();
  await button("Next graph step").click();
  await expect(viewer).toContainText("Queue A at depth 1");
  await button("Previous graph step").click();
  await expect(viewer).toContainText("Visit S");
  await button("Text view").click();
  await expect(viewer.getByRole("listitem").first()).toContainText("S — A");
  await expect(canvas).toHaveCount(0);
  await button("Show 3D").click();
  await expect(canvas).toBeVisible();
  await expect(viewer.getByRole("slider")).toHaveValue("1");
  await viewer.getByRole("img").press("ArrowLeft");
  await button("Reset view").click();
  await button("DFS").click();
  await button("Play").click();
  await expect(button("Replay")).toBeVisible({ timeout: 10000 });
  await expect(viewer).toContainText("Visit T");
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
