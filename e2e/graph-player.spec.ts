import { expect, test } from "@playwright/test";

import {
  graphExamples,
  graphInputs,
  graphProgram,
} from "../src/features/studio/graphExamples";
import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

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

test("graph focus and frontier follow the selected route into the live editor", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Graph").click();
  const link = page.getByTestId("cta-to-playground");
  const viewer = page.getByRole("region", { name: "Graph lab" });
  await button("Dijkstra").click();
  await button("Next graph step").click();
  await button("Next graph step").click();
  await button("Priority queue").click();
  await expect(viewer.getByRole("list", { name: "Priority queue" })).toHaveText(
    "A · 1",
  );
  await button("Focus mode").click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await button("Exit focus mode").click();
  await expect(viewer.locator("canvas[data-renderer]")).toBeVisible();
  await expect(link).toHaveAttribute("href", /graph-cost-v1&step=2$/);
  await page.getByRole("button", { name: /Change A/ }).click();
  await button("View code").click();
  await expect(viewer.locator("canvas[data-renderer]")).toBeVisible();
  await button("Python").click();
  await expect(link).toHaveAttribute(
    "href",
    /language=python&demo=graph-toll-v1&step=0$/,
  );
  await button("JavaScript").click();
  await button("Next graph step").click();
  await expect(link).toHaveAttribute("href", /graph-toll-v1&step=1$/);
  await link.click();
  await waitForPlaygroundMonacoEditor(page);
  await expect(viewer.getByRole("slider")).toHaveValue("1");
  await expect(viewer).toContainText("Settle S");
  await button("Run").click();
  await expect(
    page.getByText("Matches this case", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await expect(viewer).toHaveCount(0);
  await expect(page.getByText(/Live · parent/)).toBeVisible();
  await expect(page.locator("canvas[data-renderer]:visible")).toHaveCount(1);
  await button("2D").click();
  await expect(page.locator("canvas[data-renderer]:visible")).toHaveCount(0);
});
for (const example of graphExamples) {
  test(
    example.method +
      " toll " +
      example.toll +
      " follows edits, rewind and a corrected rerun",
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(
        "/playground/" +
          example.slug +
          "/case-1/solution-1?view=code&demo=" +
          example.id,
      );
      await dismissCookieBannerIfVisible(page);
      await waitForPlaygroundMonacoEditor(page);
      const original = graphProgram(example, false);
      const edited =
        example.method === "BFS"
          ? original.replace(
              "const step =",
              'if (other === "B") continue\n    const step =',
            )
          : example.method === "DFS"
            ? original.replace(
                ".sort()",
                '.sort(([left],[right]) => "BTSACDEFGHIV".indexOf(left) - "BTSACDEFGHIV".indexOf(right))',
              )
            : original.replace(
                "const step = dist.get(node) + cost",
                'const step = dist.get(node) + cost + (other === "' +
                  (example.toll === 9 ? "B" : "A") +
                  '" ? 100 : 0)',
              );
      const expected =
        example.method === "BFS"
          ? "S → A → C → D → T"
          : example.method === "DFS"
            ? "S → B → T"
            : example.toll === 9
              ? "S → A → T"
              : "S → B → C → T";
      const seek = page.getByRole("slider", { name: "Operation", exact: true });
      const live = page.getByText(/Live · parent/);
      for (const [code, status, path] of [
        [edited, "Differs on this case", expected],
        [
          original,
          "Matches this case",
          graphInputs(example).trace.path.join(" → "),
        ],
      ] as const) {
        await page
          .locator(".monaco-editor .view-lines:visible")
          .first()
          .locator(".view-line")
          .first()
          .click();
        await pasteMonacoSource(page, code);
        await page.getByRole("button", { name: "Run", exact: true }).click();
        await expect(page.getByText(status, { exact: true })).toBeVisible({
          timeout: 20000,
        });
        await seek.press("End");
        await expect(live).toHaveAttribute("title", path);
        await seek.press("Home");
        await expect(live).toBeVisible();
        await expect(live).not.toHaveAttribute("title", path);
        await seek.press("End");
        await expect(live).toHaveAttribute("title", path);
      }
    },
  );
}

test("changing search keeps custom directed roads local until reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const edit = page.getByTestId("cta-to-playground");
  await button("Graph").click();
  await button("Edit graph").click();
  const map = page.getByRole("textbox", { name: /Roads/ });
  const custom = "X A 2\nX B 5\nA T 3\nB T 2\nT X 1\nZ";
  await map.fill(custom);
  await page.getByRole("textbox", { name: "Start" }).fill("X");
  await page.getByRole("checkbox", { name: "Directed roads" }).check();
  await button("Run search").click();
  await button("Close graph").click();
  const lab = page.getByRole("region", { name: "Graph lab" });
  for (const [method, result] of [
    ["DFS", "2 edges"],
    ["Dijkstra", "Cost 5"],
  ] as const) {
    await button(method).click();
    const progress = lab.getByRole("slider");
    await expect(progress).toHaveValue("0");
    await progress.press("End");
    await expect(
      lab.locator("output").filter({ hasText: "X → A → T" }),
    ).toContainText(result);
    await expect(edit).toHaveCount(0);
    await expect(page.locator("canvas[data-renderer]")).toHaveCount(1);
    await expect(page).toHaveURL(/\/$/);
  }
  await button("Edit graph").click();
  await expect(map).toHaveValue(custom);
  await expect(page.getByRole("textbox", { name: "Start" })).toHaveValue("X");
  await button("Reset").click();
  await button("Close graph").click();
  await expect(edit).toHaveAttribute("href", /demo=graph-cost-v1&step=0$/);
});
