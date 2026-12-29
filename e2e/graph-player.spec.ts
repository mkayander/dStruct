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
