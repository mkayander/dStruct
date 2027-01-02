import { expect, type Page, test } from "@playwright/test";

import { disableWebGL } from "./helpers/disableWebGL";
import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import {
  pasteMonacoSource,
  waitForPlaygroundMonacoEditor,
} from "./helpers/playgroundMonacoEditor";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

const javascript = `function escapeMaze(grid) {
  if (grid[0][0]) return [];
  if (grid[4][4]) return [];
  const queue = [[0]], seen = new Set([0]);
  for (const route of queue) {
    const id = route[route.length-1];
    if (id === 24) return route;
    for (const next of [id+1,id+5,id-1,id-5]) {
      if (next<0 || next>24 || Math.abs(next%5-id%5)>1 || seen.has(next)) continue;
      if (grid[Math.floor(next/5)][next%5]) continue;
      seen.add(next);
      queue.push(route.concat(next));
    }
  }
  return [];
}`;
const python = `def escape_maze(grid):
    if grid[0][0]: return []
    if grid[4][4]: return []
    queue, seen = [[0]], {0}
    for path in queue:
        cell = path[-1]
        if cell == 24: return path
        for other in (cell+5,cell+1,cell-5,cell-1):
            if not 0 <= other < 25 or abs(other%5-cell%5)>1 or other in seen: continue
            if grid[other//5][other%5]: continue
            seen.add(other)
            queue.append(path+[other])
    return []`;

async function openMission(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://localhost:3113/playground?view=pip");
  await dismissCookieBannerIfVisible(page);
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const editor = page.getByTestId("pip-editor");
  const lines = editor.locator(".monaco-editor .view-lines:visible");
  async function replace(code: string) {
    await waitForPlaygroundMonacoEditor(page);
    await lines
      .locator(".view-line")
      .first()
      .click({ position: { x: 5, y: 5 }, timeout: 30000 });
    await pasteMonacoSource(page, code);
  }
  const language = page.getByRole("combobox", {
    name: "Language",
    exact: true,
  });
  const status = page
    .getByRole("region", { name: "Pip replay" })
    .getByRole("status");
  async function submit(code: string, expected: RegExp = /Both inputs passed/) {
    await replace(code);
    await expect(status).toHaveCount(0);
    await action("Run code").click();
    await expect(status).toContainText(expected, { timeout: 55000 });
  }
  return { action, editor, language, status, submit, replace, lines };
}

test("A typed first move survives Home and a checked rerun offers the next maze", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://localhost:3113/");
  await dismissCookieBannerIfVisible(page);
  await page.getByRole("link", { name: /Help Pip escape/ }).click();
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const status = page
    .getByRole("region", { name: "Pip replay" })
    .getByRole("status");
  await waitForPlaygroundMonacoEditor(page);
  await action("Code").click();
  const lines = page.getByTestId("pip-editor").locator(".view-line");
  await lines
    .filter({ hasText: /return\s+\[0\]/ })
    .first()
    .click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.insertText("return [0, 1];");
  await expect(lines.filter({ hasText: /return\s+\[0,\s*1\]/ })).toBeVisible();
  await expect(status).toHaveCount(0);
  await action("Run code").click();
  await expect(status).toContainText("Pip moved!", { timeout: 15000 });
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: /Continue with Pip.*Level 1/ }).click();
  await waitForPlaygroundMonacoEditor(page);
  await expect(lines.filter({ hasText: /return\s+\[0,\s*1\]/ })).toBeVisible();
  await expect(status).toHaveCount(0);
  await action("Code").click();
  await pasteMonacoSource(page, javascript);
  await action("Run code").click();
  await expect(status).toContainText("Both inputs passed", { timeout: 15000 });
  await action("Next · Level 2").click();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Level 2 / })).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(page.getByText("MAZE · 1/8")).toBeVisible();
  await expect(status).toHaveCount(0);
});

test("Pip resumes an out-of-order win and offers replay after all eight checks", async ({
  page,
}) => {
  const { action, submit, status, language } = await openMission(page);
  await page.setViewportSize({ width: 360, height: 800 });
  const level = (number: number) =>
    page.getByRole("button", { name: new RegExp("^Level " + number + " ") });
  await language.selectOption("javascript");
  await level(3).click();
  await submit(javascript);
  await expect(status).toContainText("Level 3 checked");
  await expect(level(1)).toHaveAttribute("data-done", "false");
  await action("Next · Level 4").click();
  await page.goto("http://localhost:3113/");
  await page.reload();
  await page.getByRole("link", { name: /Continue with Pip.*Level 4/ }).click();
  await expect(level(4)).toHaveAttribute("aria-current", "step");
  await expect(status).toHaveCount(0);
  await expect(level(3)).toHaveAttribute("data-done", "true");
  // Exercise the final unchecked bit without replaying seven unrelated levels.
  await page.evaluate(() =>
    localStorage.setItem(
      "dstruct:pip:solver:v1:null",
      JSON.stringify({ level: 0, mask: 254 }),
    ),
  );
  await page.reload();
  await submit(javascript);
  await expect(status).toContainText("World complete · 8/8");
  await action("Replay level 1").click();
  await expect(page.getByText("MAZE · 8/8")).toBeVisible();
  await expect(level(1)).toHaveAttribute("aria-current", "step");
});

for (const lang of ["javascript", "python"]) {
  test(
    "Pip keeps a renamed " +
      lang +
      " read distinct from the wrong answer after truncation",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await disableWebGL(page);
      await page.addInitScript(() => {
        Reflect.set(window, "AudioContext", undefined);
        Reflect.set(window, "webkitAudioContext", undefined);
      });
      const { action, submit, status, language, replace, editor } =
        await openMission(page);
      await language.selectOption(lang);
      // Wait for the automatic WebGL fallback before interacting with the board.
      await expect(action("3D")).toBeVisible();
      const source =
        lang === "javascript"
          ? "function escapeMaze(terrain) {\n  for(let turn=0;turn<300;turn++){\n    const obstacle=terrain[1][1];\n  }\n  return [0,1,2];\n}"
          : "def escape_maze(terrain):\n    for turn in range(300):\n        obstacle=terrain[1][1]\n    return [0,1,2]";
      await submit(source, /Finish at 24/);
      await expect(status).toContainText("Only the first part");
      const cursor = page.getByLabel("Route position");
      await cursor.press("Home");
      await expect(status).toContainText("Read · cell 6 · line 3");
      await expect(editor).toHaveAttribute("data-line", "3");
      await expect(status.locator("code")).toContainText("terrain[1][1]");
      await expect(page.locator('button[data-current="true"]')).toHaveText(
        /6$/,
      );
      await cursor.press("End");
      await expect(status).toContainText("Your route · 0 → 1 → 2");
      await expect(status).toContainText("Finish at 24");
      await expect(page.getByText("MAZE · 0/8")).toBeVisible();
      await page.setViewportSize({ width: 568, height: 320 });
      // Rewind the three returned cells to the final captured read.
      for (let i = 0; i < 3; i++) await cursor.press("ArrowLeft");
      await expect(cursor).toHaveAttribute(
        "aria-valuetext",
        /grid read, cell 6$/,
      );
      await expect(status).toContainText(/line 3 · read \d+×/);
      await expect(status.locator("code")).toBeInViewport({ ratio: 0.99 });
      await expect(action("Step forward")).toBeInViewport({ ratio: 0.99 });
      await expect(editor).toHaveAttribute("data-line", "3");
      await expect(page.locator('button[data-current="true"]')).toHaveText(
        /6$/,
      );
      await cursor.press("ArrowRight");
      await expect(cursor).toHaveAttribute(
        "aria-valuetext",
        /returned route, cell 0$/,
      );
      await expect(page.locator('button[data-current="true"]')).toHaveCount(0);
      await expect(status).toContainText("Finish at 24");
      await page.setViewportSize({ width: 390, height: 844 });
      await replace(source.replaceAll("terrain", "tiles"));
      await expect(cursor).toHaveCount(0);
      await expect(status).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}

test("A fixed answer cannot earn progress and a collision identifies the wall", async ({
  page,
}) => {
  const { submit, language } = await openMission(page);
  await language.selectOption("javascript");
  await submit(
    "function escapeMaze(grid){grid[1][1]=0;return [0,1,6]}",
    /is a wall/,
  );
  await submit(
    "function escapeMaze(grid){return [0,1,2,7,12,17,22,23,24]}",
    /Maze 1 · Passed/,
  );
  await page.getByText("Second input", { exact: true }).click();
  await expect(page.getByText(/\[\[\[0,1,0,0,0\]/)).toBeVisible();
  const canvas = page.getByRole("img", { name: /3D maze/ });
  const primary = (await canvas.isVisible())
    ? await canvas.elementHandle()
    : null;
  if (primary) await canvas.press("+");
  await page.getByRole("button", { name: "Inspect maze 2" }).click();
  await expect(page.getByText("0 → 1 hits a wall.")).toBeVisible();
  if (primary) {
    await expect(canvas).toHaveAccessibleName(/^Maze 2, 3D maze, 100%/);
    await canvas.press("-");
    await expect(canvas).toHaveAccessibleName(/^Maze 2, 3D maze, 85%/);
    await page.getByRole("button", { name: "Back to maze 1" }).click();
    await expect(canvas).toHaveAccessibleName(/^3D maze, 115%/);
    expect(
      await canvas.evaluate(
        (current, original) => current === original,
        primary,
      ),
    ).toBe(true);
  }
  await expect(page.getByText("MAZE · 0/8")).toBeVisible();
});

for (const language of ["javascript", "python"] as const) {
  test("Inspect maze 2 and retry in " + language, async ({ page }) => {
    await disableWebGL(page);
    const {
      action,
      editor,
      status,
      submit,
      language: selector,
    } = await openMission(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await selector.selectOption(language);
    await expect(action("3D")).toBeVisible();
    let runs = 0;
    page.on("request", (request) => {
      if (request.url() === "http://127.0.0.1:4174/") runs++;
    });
    const first = "[0,1,2,7,12,17,22,23,24]";
    const later = "[0,5,6,1,2]";
    await submit(
      language === "javascript"
        ? "function escapeMaze(grid){return grid[0][1] ? " +
            later +
            " : " +
            first +
            "}"
        : "def escape_maze(grid): return " +
            later +
            " if grid[0][1] else " +
            first,
      /Maze 1 · Passed/,
    );
    expect(runs).toBe(2);
    const cursor = page.getByLabel("Route position");
    await cursor.press("Home");
    await expect(status).toContainText("Read · cell 1");
    await expect(editor).toHaveAttribute("data-line", "1");
    const start = await cursor.inputValue();
    const inspect = action("Inspect maze 2");
    await inspect.press("Enter");
    await expect(status).toContainText("Maze 2 · Failed");
    await expect(status).toContainText("6 → 1 hits a wall.");
    await expect(status).not.toContainText("Read ·");
    await expect(cursor).toHaveCount(0);
    await expect(action("Sound")).toHaveCount(0);
    await expect(editor).not.toHaveAttribute("data-line");
    await expect(action("Maze 2, cell 6, last safe cell")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const rejected = action("Maze 2, cell 1, rejected, wall");
    const back = action("Back to maze 1");
    await expect(back).toBeFocused();
    for (const [width, height] of [
      [360, 800],
      [800, 360],
      [1212, 799],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(rejected).toBeInViewport({ ratio: 0.99 });
      await expect(page.getByText("6 → 1 hits a wall.")).toBeInViewport({
        ratio: 0.99,
      });
      await expect(back).toBeInViewport({ ratio: 0.99 });
      await expect(action("Edit code")).toBeInViewport({ ratio: 0.99 });
    }
    await back.press("Enter");
    await expect(cursor).toHaveValue(start);
    await expect(editor).toHaveAttribute("data-line", "1");
    await expect(status).toContainText("Read · cell 1");
    await expect(inspect).toBeFocused();
    await inspect.press("Enter");
    await action("Edit code").press("Enter");
    await expect(editor.locator(".monaco-editor.focused")).toBeVisible();
    await expect(editor.locator(".view-lines:visible")).toContainText(later);
    expect(runs).toBe(2);
    await expect(page.getByText("MAZE · 0/8")).toBeVisible();
    await pasteMonacoSource(
      page,
      language === "javascript" ? javascript : python,
    );
    await expect(status).toHaveCount(0);
    await expect(rejected).toHaveCount(0);
    await action("Run code").click();
    await expect(status).toContainText("Both inputs passed", {
      timeout: 55000,
    });
    await expect(page.getByText("MAZE · 1/8")).toBeVisible();
    expect(runs).toBe(4);
  });
}

for (const [lang, code] of [
  ["javascript", javascript],
  ["python", python],
] as const) {
  test(
    "Pip teaches one undoable " + lang + " move without credit or auto-run",
    async ({ page }) => {
      const { action, editor, language, status, submit, lines } =
        await openMission(page);
      if (lang === "javascript")
        await page.setViewportSize({ width: 360, height: 800 });
      await language.selectOption(lang);
      const run = action("Run code");
      const show = action("Show first move");
      const apply = action("Apply edit");
      const levelOne = page.getByRole("button", { name: /^Level 1 / });
      const edited = /return\s+\[0,\s+1\]/;
      await expect(run).toBeInViewport({ ratio: 1 });
      await expect(show).toBeInViewport({ ratio: 1 });
      await expect(action("Task details")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await run.click();
      await expect(status).toContainText("Your route · 0", { timeout: 55000 });
      if (await action("2D").isVisible()) await action("2D").click();
      await show.press("Enter");
      await expect(action("Start at cell 0")).toBeInViewport();
      await expect(action("Suggested move to cell 1")).toBeInViewport();
      await expect(
        page.getByTestId("pip-first-move").locator("code"),
      ).toHaveText(lang === "javascript" ? "return [0, 1];" : "return [0, 1]");
      await expect(lines).not.toContainText(edited);
      await expect(levelOne).toHaveAttribute("data-done", "false");
      await apply.press("Enter");
      await expect(lines).toContainText(edited);
      await expect(lines).toContainText("Return the cell IDs in order");
      await expect(status).toHaveCount(0);
      await expect(show).toHaveCount(0);
      const mac = await page.evaluate(() =>
        navigator.userAgent.includes("Macintosh"),
      );
      await page.keyboard.press(mac ? "Meta+z" : "Control+z");
      await expect(lines).toContainText(/return\s+\[0\]/);
      await show.click();
      await apply.click();
      await expect(lines).toContainText(edited);
      await page.reload();
      await waitForPlaygroundMonacoEditor(page);
      await expect(language).toHaveValue(lang);
      await expect(lines).toContainText(edited);
      await expect(status).toHaveCount(0);
      if (await action("2D").isVisible()) await action("2D").click();
      await action("Code").click();
      await expect(editor.locator(".monaco-editor.focused")).toBeVisible();
      await run.click();
      await expect(status).toContainText("Pip moved!", { timeout: 55000 });
      await expect(status).toBeInViewport();
      await expect(status).toContainText("Your route · 0 → 1");
      await expect(page.getByLabel("Route position")).toHaveAttribute(
        "aria-valuetext",
        /returned route, cell 1$/,
      );
      await expect(action("●1")).toBeInViewport();
      await expect(levelOne).toHaveAttribute("data-done", "false");
      await action("See hint").press("Enter");
      await expect(page.getByText("Hint", { exact: true })).toBeFocused();
      await action("Results").click();
      await expect(status).toBeInViewport();
      await action("Code").click();
      await submit(code);
      await expect(status).toBeInViewport();
      await expect(levelOne).toHaveAttribute("data-done", "true");
      const next = page.getByRole("button", { name: /^Level 2 / });
      await action("Next · Level 2").click();
      await expect(next).toHaveAttribute("aria-current", "step");
      await expect(show).toHaveCount(0);
    },
  );

  test(
    "Pip replays real " + lang + " reads separately from the returned path",
    async ({ page }) => {
      const { action, editor, language, status, submit, replace, lines } =
        await openMission(page);
      await page.setViewportSize({ width: 1280, height: 840 });
      const canvas = page.getByRole("img", { name: /3D maze/ });
      if (await canvas.isVisible()) {
        const screen = page.viewportSize()!;
        const box = await canvas.boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(screen.width - 2);
        const panel = await editor.boundingBox();
        expect(panel!.x + panel!.width).toBeLessThan(screen.width / 2);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await language.selectOption(lang);
      await submit(code);
      await expect(page.getByText("MAZE · 1/8")).toBeVisible();
      await expect(status).toContainText(
        lang === "javascript" ? "Your route · 0 → 1" : "Your route · 0 → 5",
      );
      if (await action("2D").isVisible()) await action("2D").click();
      const cursor = page.getByLabel("Route position");
      await cursor.press("Home");
      const tile = page.locator('button[data-current="true"]');
      async function checkRead(id: number, line: number) {
        await expect(status).toContainText(
          "Read · cell " + id + " · line " + line,
        );
        await expect(editor).toHaveAttribute("data-line", String(line));
        await expect(status.locator("code")).toHaveText(
          code.split("\n")[line - 1]!.trim(),
        );
        await expect(tile).toHaveText(new RegExp("^\\D*" + id + "$"));
      }
      await checkRead(0, 2);
      await action("Code").click();
      await expect(editor).toBeInViewport();
      await expect(editor).toHaveAttribute("data-line", "2");
      await action("Results").click();
      await expect(status).toBeInViewport();
      await checkRead(0, 2);
      const controls = page.getByRole("group", { name: "Playback controls" });
      const play = action("Play");
      const initial = await play.boundingBox();
      const speed = controls.getByLabel("Playback speed");
      await speed.selectOption("0.5");
      await play.click();
      await expect(action("Pause")).toBeVisible();
      expect(await action("Pause").boundingBox()).toEqual(initial);
      await action("Pause").click();
      await cursor.press("Home");
      await expect(cursor).toHaveAttribute(
        "aria-valuetext",
        /grid read, cell 0$/,
      );
      await expect(action("Step back")).toBeDisabled();
      await action("Step forward").click();
      await checkRead(24, 3);
      await action("Step back").click();
      await checkRead(0, 2);
      await cursor.press("End");
      await expect(tile).toHaveCount(0);
      await expect(status).toContainText("Your route");
      await expect(action("Step forward")).toBeDisabled();
      await expect(cursor).toHaveAttribute(
        "aria-valuetext",
        /returned route, cell 24$/,
      );
      expect(await action("Replay").boundingBox()).toEqual(initial);
      await action("Replay").click();
      await expect(action("Pause")).toBeVisible();
      await cursor.press("End");
      await expect(action("Replay")).toBeVisible();
      const marker =
        lang === "javascript" ? "// editedSolver" : "# editedSolver";
      await replace(marker + "\n" + code);
      await expect(status).toHaveCount(0);
      await page.reload();
      await waitForPlaygroundMonacoEditor(page);
      await expect(lines).toContainText("editedSolver", { timeout: 30000 });
      await expect(status).toHaveCount(0);
      await expect(page.getByText("MAZE · 1/8")).toBeVisible();
    },
  );
}

test("Pip validates both water boundaries and distinguishes example paths from reads", async ({
  page,
}) => {
  const { submit, language, status } = await openMission(page);
  await language.selectOption("javascript");
  const search = `function reachable(rows,cols,blocked,cross) {
    const queue = [], seen = new Set();
    for(let i=0;i<(cross?cols:1);i++) if(!blocked.has(i)) queue.push(i);
    for(const id of queue){
      if(seen.has(id)) continue;
      seen.add(id);
      if(cross ? id >= rows*cols-cols : id === rows*cols-1) return true;
      for(const next of [id+1,id-1,id+cols,id-cols]){
        if(next<0||next>=rows*cols||blocked.has(next)) continue;
        if(Math.floor(id/cols)!==Math.floor(next/cols)&&id%cols!==next%cols) continue;
        queue.push(next);
      }
    }
    return false;
  }`;
  const rising =
    search +
    `
  function solve(grid){
    const size = grid.length;
    for(let time=0;time<size*size;time++){
      const blocked=new Set();
      for(let id=0;id<size*size;id++) if(grid[Math.floor(id/size)][id%size]>time) blocked.add(id);
      if(reachable(size,size,blocked,false)) return time;
    }
  }`;
  const crossing =
    search +
    `
  function solve(rows,cols,cells){
    const blocked=new Set();
    for(let day=0;day<cells.length;day++){
      const pair=cells[day];
      blocked.add((pair[0]-1)*cols+pair[1]-1);
      if(!reachable(rows,cols,blocked,true)) return day;
    }
  }`;
  for (const [level, solver, expected] of [
    [7, rising, 16],
    [8, crossing, 7],
  ] as const) {
    await page
      .getByRole("button", { name: new RegExp("^Level " + level + " ") })
      .click();
    await submit(solver);
    await expect(page.getByLabel("Water timeline")).toHaveValue(
      String(expected),
    );
    await expect(status).toContainText("Example route");
    await page.getByLabel("Route position").press("Home");
    await expect(status).toContainText(
      "Read · cell " + (level === 7 ? 0 : 6) + " · line",
    );
  }
  await page.reload();
  await expect(page.getByText("MAZE · 2/8")).toBeVisible();
  await expect(page.getByLabel("Water timeline")).toHaveValue("7");
});

for (const languageName of ["javascript", "python"]) {
  test(
    "Pip counts repeated " +
      languageName +
      " reads without treating them as movement",
    async ({ page }) => {
      const { action, language, status, submit } = await openMission(page);
      await language.selectOption(languageName);
      const code =
        languageName === "javascript"
          ? "function escapeMaze(grid) {\n  const wall = grid[1][1];\n  const again = grid[1][1];\n  return [0,1,2];\n}"
          : "def escape_maze(grid):\n    wall = grid[1][1]\n    again = grid[1][1]\n    return [0,1,2]";
      await page.setViewportSize({ width: 568, height: 320 });
      await submit(code, /Finish at 24/);
      const cursor = page.getByLabel("Route position");
      await cursor.press("Home");
      await expect(status).toContainText("Read · cell 6 · line 2");
      await expect(status.locator("code")).toBeInViewport({ ratio: 0.99 });
      await expect(action("Step forward")).toBeInViewport({ ratio: 0.99 });
      await expect(page.getByRole("img", { name: /3D maze/ })).toBeInViewport({
        ratio: 0.99,
      });
      await action("Step forward").click();
      await expect(status).toContainText("Read · cell 6 · line 3 · read 2×");
      await action("Step forward").click();
      await expect(status).toContainText("Your route · 0 → 1 → 2");
      await action("Step back").click();
      await expect(status).toContainText("Read · cell 6 · line 3 · read 2×");
    },
  );
}
