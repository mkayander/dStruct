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
    ["Sorting", "sort-v1", "swap(a, i, j)"],
    ["Tree", "tree-v1", "invert(node.left)"],
    ["Maze", "maze-v1", "q.push(n)"],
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
  await page.getByRole("button", { name: "Graph", exact: true }).click();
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
  await page.getByRole("button", { name: "Tree", exact: true }).click();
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

test("phone comparison switches the active trace, counters and editor link", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const link = page.getByTestId("cta-to-playground");
  await button("Compare 4").click();
  for (const algorithm of ["Bubble", "Insertion", "Selection"]) {
    await button(algorithm + " sort").click();
    await button("Step forward").click();
    await expect(link).toHaveAttribute(
      "href",
      new RegExp("demo=" + algorithm.toLowerCase() + "-v1&step=1$"),
    );
    await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
  }
  await button("Maze").click();
  await button("Compare 2").click();
  await expect(page.getByRole("row", { name: /Maze BFS/ })).toContainText("28");
  await button("Maze DFS").click();
  await button("Step forward").click();
  await expect(link).toHaveAttribute("href", /demo=maze-dfs-v1&step=1$/);
  await button("Graph").click();
  await button("Dijkstra").click();
  await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
