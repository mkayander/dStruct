import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";

test.use({ reducedMotion: "reduce" });

test("one stage keeps the selected operation, source and link in sync", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  for (const [scene, key, line] of [
    ["Quick sort", "sort-v1", "swap(a, i, j)"],
    ["Invert tree", "tree-v1", "invert(node.left)"],
    ["Maze BFS", "maze-v1", "q.push(n)"],
  ] as const) {
    await page.getByRole("button", { name: scene, exact: true }).click();
    await page.getByRole("button", { name: "Step forward" }).click();
    await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: /Edit this example/ }).first(),
    ).toHaveAttribute("href", new RegExp("demo=" + key + "&step=1$"));
    const code = page.getByRole("button", { name: "View code" });
    await code.click();
    await expect(page.locator('code[aria-current="step"]')).toContainText(line);
    await code.click();
    await page.getByRole("button", { name: "Step back" }).click();
    await expect(
      page.getByRole("button", { name: "Step back" }),
    ).toBeDisabled();
  }
  await page.getByRole("button", { name: "DFS", exact: true }).click();
  await expect(
    page.locator("output").filter({ hasText: "4 edges" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Dijkstra" }).click();
  await expect(
    page.locator("output").filter({ hasText: "Cost 6" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Change A/ }).click();
  await expect(
    page.locator("output").filter({ hasText: "Cost 4" }),
  ).toBeVisible();
});

test("the reviewed tree opens paused and Run replaces the recording", async ({
  page,
}) => {
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await page.getByRole("button", { name: "Invert tree", exact: true }).click();
  await page.getByRole("button", { name: "Step forward" }).click();
  await page
    .getByRole("link", { name: /Edit this example/ })
    .first()
    .click();
  await waitForPlaygroundMonacoEditor(page);
  await expect(
    page.locator("strong:visible").filter({ hasText: /^Visiting node 2$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Run$/i }).click();
  await expect(
    page.locator("strong:visible").filter({ hasText: /^Visiting node 2$/ }),
  ).toHaveCount(0);
  await expect(
    page
      .locator("pre:visible")
      .filter({ hasText: /1,\s*3,\s*2,\s*7,\s*6,\s*5,\s*4/ })
      .first(),
  ).toBeVisible({ timeout: 15000 });
});
