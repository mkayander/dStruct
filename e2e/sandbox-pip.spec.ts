import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");
test("Pip uses actual isolated function returns, clears edited results and restores drafts", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://localhost:3113/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const solution = page.getByLabel("Solution", { exact: true });
  for (const [language, code] of [
    [
      "JavaScript",
      "function escapeMaze(grid){grid[0][0]=1;return [0,1,2,7,12,17,22,23,24]}",
    ],
    ["Python", "def escape_maze(grid):\n    return [0,5,10,11,12,17,22,23,24]"],
  ] as const) {
    await page.getByRole("button", { name: language, exact: true }).click();
    await solution.fill(code);
    await page.getByRole("button", { name: "Run code" }).click();
    await expect(page.getByText(/Both goals complete/)).toBeVisible({
      timeout: 30000,
    });
    await solution.fill(code + " ");
    await expect(page.getByText(/Both goals complete/)).toHaveCount(0);
    await page.reload();
    await expect(solution).toHaveValue(code + " ");
    await expect(page.getByText(/Both goals complete/)).toHaveCount(0);
  }
});
