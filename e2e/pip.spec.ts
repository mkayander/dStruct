import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test("Pip saves separate drafts and exports runnable examples with guest execution disabled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const runnerRequests: string[] = [];
  page.on("request", (request) => {
    if (
      ["dstruct-runner.vercel.app", "127.0.0.1:4174"].includes(
        new URL(request.url()).host,
      )
    )
      runnerRequests.push(request.url());
  });
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const select = page.getByRole("combobox", { name: "Language", exact: true });
  const editor = page.getByLabel("Solution", { exact: true });
  await expect(page.getByText(/Running code here is disabled/)).toBeVisible();
  await expect(action("Run code")).toHaveCount(0);
  await expect(action("Download example")).toHaveCount(1);
  await expect(
    page.getByRole("button", {
      name: /^(Interview|Commands|Draw|Run moves|Test route)$/,
    }),
  ).toHaveCount(0);
  const samples = [
    [
      "javascript",
      "function escapeMaze(grid) { return []; }",
      "js",
      "console.log(escapeMaze",
    ],
    [
      "python",
      "def escape_maze(grid):\n    return []",
      "py",
      "print(escape_maze",
    ],
  ] as const;
  for (const [language, code, extension, prefix] of samples) {
    await select.selectOption(language);
    await editor.fill(code);
    const downloading = page.waitForEvent("download");
    await action("Download example").click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe("pip-1." + extension);
    const stream = await file.createReadStream();
    let content = "";
    for await (const chunk of stream) content += chunk.toString();
    const start = code + "\n\n" + prefix + "(";
    expect(content.startsWith(start)).toBe(true);
    expect(content.endsWith("))\n")).toBe(true);
    const grid = JSON.parse(content.slice(start.length, -3));
    expect(grid).toHaveLength(5);
    expect(grid[1]).toEqual([0, 1, 0, 0, 0]);
  }
  await page.reload();
  await expect(select).toHaveValue("python");
  await expect(editor).toHaveValue(samples[1][1]);
  await select.selectOption("javascript");
  await expect(editor).toHaveValue(samples[0][1]);
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
  await expect(page.locator("iframe[title='Isolated execution']")).toHaveCount(
    0,
  );
  expect(runnerRequests).toEqual([]);
});

test("Pip level and water controls survive reload without awarding progress", async ({
  page,
}) => {
  await page.goto("/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const level = page.getByRole("button", { name: /^Level 8 / });
  await level.click();
  const day = page.getByLabel("Water timeline");
  await day.press("Home");
  for (let i = 0; i < 7; i++) await day.press("ArrowRight");
  await page.reload();
  await expect(level).toHaveAttribute("aria-current", "step");
  await expect(day).toHaveValue("7");
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run code" })).toHaveCount(0);
});
