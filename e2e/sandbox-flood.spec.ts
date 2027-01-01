import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

// Read enough cells to exhaust the observation budget before doing any search.
// A passing scalar still requires evaluating both inputs after capture stops.
const javascript = `function solve(rows, cols, cells) {
  for (let count = 0; count < 300; count++) {
    const sample = cells[0];
  }
  const dry = new Set();
  for (let day = cells.length - 1; day >= 0; day--) {
    const [row, col] = cells[day];
    dry.add((row - 1) * cols + col - 1);
    const stack = [], seen = new Set();
    for (let top = 0; top < cols; top++) stack.push(top);
    while (stack.length) {
      const id = stack.pop();
      if (!dry.has(id) || seen.has(id)) continue;
      seen.add(id);
      if (id >= (rows - 1) * cols) return day;
      stack.push(id - cols, id + cols);
      if (id % cols > 0) stack.push(id - 1);
      if (id % cols < cols - 1) stack.push(id + 1);
    }
  }
}`;
const python = `def solve(rows, cols, cells):
    for count in range(300):
        sample = cells[0]
    dry = set()
    for day in range(len(cells)-1, -1, -1):
        dry.add(tuple(cells[day]))
        stack = [(1, col) for col in range(1, cols+1)]
        seen = set()
        while stack:
            row, col = stack.pop()
            if (row, col) in seen or (row, col) not in dry:
                continue
            if row == rows:
                return day
            seen.add((row, col))
            stack.extend([(row-1,col), (row+1,col), (row,col-1), (row,col+1)])`;

for (const [language, source] of [
  ["javascript", javascript],
  ["python", python],
] as const) {
  test(
    "Flood separates " +
      language +
      " schedule reads, example crossing and day controls",
    async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("http://localhost:3113/playground?view=pip");
      await dismissCookieBannerIfVisible(page);
      const action = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const level = page.getByRole("button", { name: /^Level 8 / });
      await level.click();
      await page
        .getByRole("combobox", { name: "Language", exact: true })
        .selectOption(language);
      const readout = page
        .getByRole("region", { name: "Pip replay" })
        .getByRole("status");
      const timeline = page.getByLabel("Water timeline");
      const cursor = page.getByLabel("Route position");
      const submit = async (code: string, expected: string) => {
        await waitForPlaygroundMonacoEditor(page);
        await page
          .getByTestId("pip-editor")
          .locator(".view-line")
          .first()
          .click({ position: { x: 4, y: 4 } });
        await pasteMonacoSource(page, code);
        await expect(readout).toHaveCount(0);
        await action("Run code").click();
        await expect(readout).toContainText(expected, { timeout: 55000 });
      };
      if (await action("2D").isVisible()) await action("2D").click();
      await timeline.press("End");
      await submit(
        language === "python"
          ? "def solve(rows, cols, cells):\n    cells[0][0] = 1\n    return 7"
          : "function solve(rows,cols,cells){cells[0][0]=1;return 7;}",
        "second input",
      );
      await expect(level).toHaveAttribute("data-done", "false");
      await expect(timeline).toHaveValue("25");
      await expect(readout).not.toContainText("Example route");
      await submit(
        language === "python"
          ? "def solve(rows, cols, cells):\n    return True"
          : "function solve(rows,cols,cells){return true;}",
        "Return one integer.",
      );
      await expect(level).toHaveAttribute("data-done", "false");
      await expect(cursor).toHaveCount(0);
      await submit(source, "Both inputs passed");
      await expect(readout).toContainText("Only the first part");
      await expect(readout).toContainText(
        "Example route · 2 → 7 → 12 → 17 → 22",
      );
      await expect(timeline).toHaveValue("7");
      await cursor.press("Home");
      await expect(readout).toContainText("Read · cell 6");
      await expect(readout.locator("code")).toContainText("cells[0]");
      await expect(timeline).toHaveValue("7");
      await cursor.press("End");
      await expect(cursor).toHaveAttribute(
        "aria-valuetext",
        /example route, cell 22$/,
      );
      const bridge = page.locator("button[data-wall]").nth(17);
      await expect(bridge).toHaveAttribute("data-wet", "false");
      await timeline.press("ArrowRight");
      await expect(timeline).toHaveValue("8");
      await expect(bridge).toHaveAttribute("data-wet", "true");
      await expect(cursor).toHaveCount(0);
      await expect(readout).toHaveCount(0);
      await page.reload();
      await expect(timeline).toHaveValue("8");
      await expect(level).toHaveAttribute("data-done", "true");
      await action("Run code").click();
      await expect(readout).toContainText("Both inputs passed", {
        timeout: 55000,
      });
      await expect(timeline).toHaveValue("7");
    },
  );
}
