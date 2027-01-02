import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";
import { servePython } from "./helpers/servePython";

test.use({ reducedMotion: "reduce" });

for (const [family, slug, demo, source] of [
  ["Sorting", "quick-sort", "sort", "quickSort"],
  ["Tree", "invert-tree", "tree", "invert"],
  ["Maze", "maze-bfs", "maze", "bfs"],
  ["Graph", "graph-toll", "graph-toll", "run"],
] as const) {
  for (const python of [false, true]) {
    test(
      family +
        " opens the reviewed step, then runs the edited " +
        (python ? "Python" : "JavaScript") +
        " draft",
      async ({ page }) => {
        test.setTimeout(80000);
        if (python) await servePython(page);
        await page.goto("/");
        await dismissCookieBannerIfVisible(page);
        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        await button(family).click();
        const graph = family === "Graph";
        if (graph) {
          await button("Dijkstra").click();
          await page.getByRole("button", { name: /Change A/ }).click();
        }
        await button("View code").click();
        if (python) await button("Python").click();
        await button(graph ? "Next graph step" : "Step forward").click();
        const caption = graph
          ? "Settle S"
          : await page.locator("strong:visible").innerText();
        const link = page.getByTestId("cta-to-playground");
        const destination =
          "/playground/studio-" +
          slug +
          "-v1/case-1/solution-1?view=code" +
          (python ? "&language=python" : "") +
          "&demo=" +
          demo +
          "-v1&step=1";
        await expect(link).toHaveAttribute("href", destination);
        await link.click();
        await waitForPlaygroundMonacoEditor(page);
        expect(page.url()).toContain(destination);
        const preview = page.locator("[data-preview]");
        await expect(preview.getByRole("slider")).toHaveValue("1");
        await expect(preview).toContainText(caption);
        const editor = page
          .locator(".monaco-editor .view-lines:visible")
          .first();
        await expect(editor).toContainText(python ? /def\s+run/ : source);
        await button("Run").click();
        const match = page.getByText("Matches this case", { exact: true });
        await expect(match).toBeVisible({ timeout: 35000 });
        await expect(preview).toHaveCount(0);
        await editor.locator(".view-line").first().click();
        await pasteMonacoSource(
          page,
          python
            ? "def run(*args):\n    return [999]"
            : "return function changed(){return [999]}",
        );
        await expect(editor).toContainText("999");
        await button("Run").click();
        await expect(
          page.getByText("Differs on this case", { exact: true }),
        ).toBeVisible({ timeout: 30000 });
        await expect(match).toHaveCount(0);
        await expect(preview).toHaveCount(0);
        await page.goBack();
        await expect(page).toHaveURL(/\/$/);
        await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
      },
    );
  }
}
