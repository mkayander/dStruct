import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(
  process.env.DSTRUCT_LOCAL_RUNNER !== "1",
  "Only run with the two loopback origins",
);

test.beforeEach(async ({ page }) => {
  await page.goto("http://localhost:3113/sandbox-local");
  await expect(
    page.getByRole("heading", { name: "Trace your code" }),
  ).toBeVisible();
  await dismissCookieBannerIfVisible(page);
});

for (const name of ["JavaScript", "Python"]) {
  test(
    name + " runs a real sort, steps, and clears results on edits",
    async ({ page }) => {
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(page.locator("output")).toHaveText(
        "Result · [1, 2, 4, 5, 8]",
        { timeout: 30000 },
      );
      await expect(page.locator("section canvas")).toBeVisible();
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expect(
        page.getByRole("region", { name: "Replay" }).locator("pre").first(),
      ).toContainText("Line");
      await page.getByRole("button", { name: "3D" }).click();
      await expect(page.locator("section canvas")).toHaveCount(0);
      await page.getByLabel("Arguments").fill("bad");
      await expect(page.locator("output")).toBeEmpty();
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(page.locator("output")).toContainText("JSON array");
      await expect(
        page.locator('iframe[title="Isolated execution"]'),
      ).toHaveCount(0);
    },
  );
}
test("stop, scripts, output limit and rerun", async ({ page }) => {
  const source = page.getByLabel("Source code");
  const run = page.getByRole("button", { name: "Run", exact: true });
  await page.getByLabel("Entry point").fill("");
  await source.fill("while (true) {}");
  await run.click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("output")).toHaveText("Stopped");
  await source.fill("for (let i=0;i<500;i++){ console.log(i) }");
  await run.click();
  await expect(page.locator("output")).toContainText("First 256");
  await source.fill("function double(x){ return x*2 }");
  await page.getByLabel("Entry point").fill("double");
  await page.getByLabel("Arguments").fill("[13]");
  await run.click();
  await expect(page.locator("output")).toHaveText("Result · 26");
});

test("maps custom graph fields, shows costs and undoes the view without rerunning", async ({
  page,
}) => {
  await page.getByLabel("Entry point").fill("walk");
  await page
    .getByLabel("Source code")
    .fill("function walk(stops) { return stops.length; }");
  await page.getByLabel("Arguments").fill(
    JSON.stringify([
      [
        { key: "A", links: [{ to: "B", cost: 0 }] },
        { key: "B", links: [] },
      ],
    ]),
  );
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("output")).toHaveText("Result · 2");
  const slider = page.getByRole("slider", { name: "Step", exact: true });
  const step = await slider.inputValue();
  await page.getByText("Map records to a graph").click();
  await page.getByLabel("Weight").selectOption("cost");
  await expect(page.getByText("A → B · 0")).toBeVisible();
  await expect(page.locator("section canvas")).toBeVisible();
  await expect(slider).toHaveValue(step);
  await page.getByRole("button", { name: "Undo mapping" }).click();
  await expect(slider).toHaveValue(step);
  await expect(page.locator("section canvas")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("Result · 2");
});

test("failed Python bootstrap preserves the draft and a retry starts cleanly", async ({
  page,
}) => {
  const source = page.getByLabel("Source code");
  const run = page.getByRole("button", { name: "Run", exact: true });
  const result = page.locator("output");
  const frame = page.locator('iframe[title="Isolated execution"]');
  await page.getByRole("button", { name: "Python", exact: true }).click();
  const draft = "def total(values):\n    return sum(values)";
  await source.fill(draft);
  await page.getByLabel("Entry point").fill("total");
  await page.getByLabel("Arguments").fill("[[12,30]]");
  await page.route(
    "http://127.0.0.1:4174/**/pyodide-lock.json",
    (route) => route.fulfill({ status: 503 }),
    // Exhaust both the initial request and the transient startup retry.
    { times: 2 },
  );
  await run.click();
  await expect(result).toContainText("Runtime unavailable", { timeout: 15000 });
  await expect(frame).toHaveCount(0);
  await expect(run).toBeEnabled();
  await expect(page.getByRole("slider", { name: "Step" })).toBeDisabled();
  await page.getByRole("button", { name: "JavaScript", exact: true }).click();
  await expect(source).toHaveValue(/^function sort/);
  await page.getByRole("button", { name: "Python", exact: true }).click();
  await expect(source).toHaveValue(draft);
  await expect(page.getByLabel("Entry point")).toHaveValue("total");
  await expect(page.getByLabel("Arguments")).toHaveValue("[[12,30]]");
  await run.click();
  await expect(result).toHaveText("Result · 42", { timeout: 30000 });
  await expect(frame).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Step" })).toBeEnabled();
});

test("preparation never runs the draft and a warm VM is used exactly once", async ({
  page,
}) => {
  const frame = page.locator('iframe[title="Isolated execution"]');
  const run = page.getByRole("button", { name: "Run", exact: true });
  await page
    .getByLabel("Source code")
    .fill(
      "function sort(xs){ globalThis.marker=1; xs.reverse(); return xs.length }",
    );
  await page.getByText("Inputs, limits and runtime").click();
  await page.getByRole("button", { name: "Prepare next run" }).click();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator("output")).toBeEmpty();
  await expect(frame).toHaveCount(1);
  await page.getByRole("button", { name: "Record steps" }).click();
  await run.click();
  await expect(page.locator("output")).toHaveText("Result · 5");
  await expect(frame).toHaveCount(0);
  await expect(page.getByLabel("Step", { exact: true })).toBeDisabled();
  await page.getByText("Arguments after execution").click();
  await expect(
    page.getByText("[[4, 1, 8, 2, 5]]", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Source code")
    .fill(
      "function sort(){ return [typeof marker,typeof fetch,typeof indexedDB,typeof caches,typeof postMessage,typeof Worker,typeof WebAssembly].every(value=>value==='undefined') }",
    );
  await run.click();
  await expect(page.locator("output")).toHaveText("Result · true");
});

for (const name of ["JavaScript", "Python"]) {
  const js = name === "JavaScript";
  test(
    name +
      " stops active work, enforces deadlines, reports errors and recovers",
    async ({ page }) => {
      test.setTimeout(120000);
      const run = page.getByRole("button", { name: "Run", exact: true });
      const result = page.locator("output");
      const draft = page.getByLabel("Source code");
      const frame = page.locator('iframe[title="Isolated execution"]');
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByLabel("Entry point").fill("");
      const loop = js ? "while(true){let value=1}" : "while True:\n    value=1";
      await draft.fill(loop);
      await run.click();
      await expect(page.getByRole("slider", { name: "Step" })).toBeEnabled({
        timeout: 30000,
      });
      await page.getByRole("button", { name: "Stop", exact: true }).click();
      await expect(result).toHaveText("Stopped");
      await expect(frame).toHaveCount(0);
      await expect(draft).toHaveValue(loop);
      await run.click();
      await expect(result).toHaveText(/timed out|interrupted|budget/i, {
        timeout: 35000,
      });
      await expect(frame).toHaveCount(0);
      for (const source of [
        js ? "function bad(" : "def bad(",
        js
          ? "function recur(){return recur()} recur()"
          : "def recur():\n    recur()\nrecur()",
      ]) {
        await draft.fill(source);
        await run.click();
        await expect(run).toBeVisible({ timeout: 35000 });
        await expect(result).not.toBeEmpty();
        await expect(result).not.toContainText("Result ·");
        await expect(frame).toHaveCount(0);
      }
      await draft.fill(
        js
          ? "function total(xs){return xs[0]+xs[1]}"
          : "def total(xs):\n    return xs[0]+xs[1]",
      );
      await page.getByLabel("Entry point").fill("total");
      await run.click();
      await expect(result).toHaveText("Result · 7", { timeout: 35000 });
      await expect(frame).toHaveCount(0);
    },
  );
}

test("code, inputs and results stay in the browser", async ({ page }) => {
  const leaks: string[] = [];
  const files: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      /guestMarker|privateArgument|localResult/.test(
        url.href + (request.postData() ?? ""),
      )
    )
      leaks.push("submission in request");
    if (url.origin === "http://127.0.0.1:4174") {
      if (request.method() !== "GET" || url.search || request.postData())
        leaks.push("unexpected runner request");
      files.push(url.pathname);
    }
  });
  await page
    .getByLabel("Source code")
    .fill('function guestMarker(value){return value+"localResult"}');
  await page.getByLabel("Entry point").fill("guestMarker");
  await page.getByLabel("Arguments").fill('["privateArgument"]');
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("output")).toHaveText(
    "Result · privateArgumentlocalResult",
  );
  expect(leaks).toEqual([]);
  expect(files.sort()).toEqual(["/", "/frame.js", "/javascript.js"]);
});

test("dStruct helpers record an index and remain confined to an opted-in job", async ({
  page,
}) => {
  const run = page.getByRole("button", { name: "Run", exact: true });
  const draft = page.getByLabel("Source code");
  const result = page.locator("output");
  const helpers = page.getByRole("button", { name: "dStruct helpers" });
  await page.getByText("Inputs, limits and runtime").click();
  await helpers.click();
  await draft.fill(
    'function sort(values){ values.setColor(1,"green"); const heap=new PriorityQueue({compare:(left,right)=>left-right}); for(const value of values)heap.enqueue(value); const queue=new Queue(); queue.enqueue(heap.dequeue()); return queue.dequeue(); }',
  );
  await run.click();
  await expect(result).toHaveText("Result · 1", { timeout: 15000 });
  const step = page.getByRole("slider", { name: "Step" });
  await step.press("Home");
  await step.press("ArrowRight");
  await expect(
    page.getByText("setColor · index 1 · color green", { exact: true }),
  ).toBeVisible();
  await helpers.click();
  await draft.fill(
    "function sort(values){return typeof values.setColor+' '+typeof PriorityQueue}",
  );
  await run.click();
  await expect(result).toHaveText("Result · undefined undefined", {
    timeout: 15000,
  });
});

test("the same keyboard seek updates the replay after rerunning unchanged code", async ({
  page,
}) => {
  const slider = page.getByRole("slider", { name: "Step" });
  const replay = page.getByRole("region", { name: "Replay" });
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(page.locator("output")).toHaveText(
      "Result · [1, 2, 4, 5, 8]",
      { timeout: 30000 },
    );
    const last = Number(await slider.getAttribute("max"));
    expect(last).toBeGreaterThan(0);
    await expect(slider).toHaveValue("0");
    await slider.press("End");
    await expect(slider).toHaveValue(String(last));
    await expect(
      replay.getByText(last + 1 + " / " + (last + 1), { exact: true }),
    ).toBeVisible();
    await expect(
      replay.getByText("sort · return", { exact: true }),
    ).toBeVisible();
  }
});

for (const language of ["JavaScript", "Python"]) {
  test(
    language + " prints from stdin without recording steps",
    async ({ page }) => {
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await button(language).click();
      await page.getByLabel("Entry point").fill("");
      await page
        .getByLabel("Source code")
        .fill(
          language === "Python" ? "print(input())" : "console.log(readLine())",
        );
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      await page.getByLabel("Standard input").fill("amber");
      await button("Record steps").click();
      await button("Run").click();
      const consoleText = page
        .getByRole("region", { name: "Replay" })
        .locator("details pre");
      await expect(consoleText).toHaveText("amber", { timeout: 30000 });
      await expect(page.getByRole("slider", { name: "Step" })).toBeDisabled();
      await expect(page.locator("iframe")).toHaveCount(0);
      await page.getByLabel("Standard input").fill("violet");
      await expect(consoleText).toHaveCount(0);
      await button("Run").click();
      await expect(consoleText).toHaveText("violet", { timeout: 30000 });
    },
  );
}

test("a guest can still edit and run after reloading with storage denied", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage denied", "SecurityError");
      },
    });
  });
  await page.reload();
  await dismissCookieBannerIfVisible(page);
  await expect(
    page.getByRole("button", { name: /reject non-essential/i }),
  ).toBeHidden();
  await expect(page.locator("output")).toBeEmpty();
  await page.getByLabel("Entry point").fill("double");
  await page
    .getByLabel("Source code")
    .fill("function double(value){return value * 2;}");
  await page.getByLabel("Arguments").fill("[13]");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("output")).toHaveText("Result · 26", {
    timeout: 15000,
  });
});
