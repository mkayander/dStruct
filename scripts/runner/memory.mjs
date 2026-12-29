// Optional local diagnostic. Never attach to a personal session or take
// heap snapshots. CDP measures the app renderer, excluding worker/WASM/GPU memory.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

import { workloads } from "./workloads.mjs";

const [language = "javascript", count = "50"] = process.argv.slice(2);
const total = Number(count);
assert(["javascript", "python"].includes(language));
assert(Number.isInteger(total) && total >= 1 && total <= 100);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 1400, height: 940 },
  });
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const runner = (worker) => worker.url().startsWith("http://127.0.0.1:4174/");
  const active = () => page.workers().filter(runner);
  const frames = page.locator('iframe[title="Isolated execution"]');
  const scene = page.locator("[data-observed-cursor] canvas");
  let launched = 0;
  page.on("worker", (worker) => {
    if (runner(worker)) launched++;
  });
  await page.addLocatorHandler(
    page.getByRole("button", { name: /reject non-essential/i }),
    (reject) => reject.click(),
  );
  // Loading a preference never prepares an interpreter. Keep the unprepared
  // baseline independent of time spent editing after a language click.
  await page.addInitScript((preferred) => {
    if (location.origin === "http://localhost:3113")
      localStorage.setItem("dstruct:studio-language", preferred);
  }, language);
  const response = await page.goto(
    "http://localhost:3113/playground?view=sandbox",
    { waitUntil: "domcontentloaded", timeout: 90000 },
  );
  assert(
    response?.ok() && new URL(page.url()).origin === "http://localhost:3113",
  );
  assert.equal(
    await button(
      language === "javascript" ? "JavaScript" : "Python",
    ).getAttribute("aria-pressed"),
    "true",
  );
  await button("Plain text").click();

  async function edit(fixture) {
    await page
      .getByLabel("Source code", { exact: true })
      .fill(fixture[language]);
    await page
      .getByLabel("Arguments · JSON array")
      .fill(JSON.stringify(fixture.args));
  }
  async function settle() {
    await frames.waitFor({ state: "detached", timeout: 6500 });
    await Promise.all(
      active().map((worker) => worker.waitForEvent("close", { timeout: 6500 })),
    );
  }
  async function run() {
    const before = launched;
    await button("Run").click();
    // Require a fresh worker and the correct, newly rendered operation.
    await button("Run").waitFor({ timeout: 38000 });
    assert.equal(launched, before + 1, "Expected one isolated worker per run");
    assert.equal(
      (await page.locator("main output").textContent())?.trim(),
      "Result · " + workloads.stack.result,
    );
    await page.waitForFunction(
      ({ write, line }) => {
        const stage = document.querySelector("[data-observed-cursor]");
        return (
          stage &&
          stage.querySelector("canvas")?.dataset.renderedCursor ===
            stage.dataset.observedCursor &&
          Number(
            document.querySelector("[data-source-line]")?.dataset.sourceLine,
          ) === line &&
          document
            .querySelector('[data-useful-step="true"]')
            ?.textContent.includes(write)
        );
      },
      { write: workloads.stack.write, line: workloads.stack.line },
      { timeout: 10000 },
    );
    await settle();
    assert.equal(await scene.count(), 1);
  }
  async function sample(phase, runs) {
    // Separate collection from UI latency measurements. A second collection
    // permits queued finalizers and React effect cleanup between samples.
    for (let i = 0; i < 2; i++) {
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await session.send("HeapProfiler.collectGarbage");
    }
    const { metrics } = await session.send("Performance.getMetrics");
    const values = Object.fromEntries(
      metrics.map(({ name, value }) => [name, value]),
    );
    assert(
      Number.isFinite(values.JSHeapUsedSize) && Number.isFinite(values.Nodes),
    );
    const row = {
      phase,
      runs,
      heapBytes: values.JSHeapUsedSize,
      nodes: values.Nodes,
      documents: values.Documents,
      listeners: values.JSEventListeners,
      workers: active().length,
      frames: await frames.count(),
      canvases: await scene.count(),
    };
    console.info(JSON.stringify(row));
    assert.equal(
      row.workers + row.frames,
      0,
      "Execution resources remained after cleanup",
    );
    return row;
  }

  console.info(
    JSON.stringify({
      version: browser.version(),
      language,
      total,
      scope:
        "Chromium app renderer after forced GC; excludes worker, WASM and GPU memory",
    }),
  );
  await edit(workloads.stack);
  for (let i = 0; i < 3; i++) await run();
  const baseline = await sample("warm", 0);
  let latest = baseline;
  for (let i = 1; i <= total; i++) {
    await run();
    if (i % 10 === 0 || i === total) latest = await sample("repeat", i);
  }
  await edit(workloads.stop);
  await page.evaluate(() => performance.clearMarks("sandbox-first-batch"));
  await button("Run").click();
  await page.waitForFunction(
    () => performance.getEntriesByName("sandbox-first-batch").length > 0,
    null,
    { timeout: 35000 },
  );
  assert.equal(
    active().length,
    1,
    "Stop workload did not reach an active runner",
  );
  await button("Stop").click();
  await page.getByText("Stopped", { exact: true }).waitFor();
  const workersAtFeedback = active().length;
  const framesAtFeedback = await frames.count();
  const feedback = performance.now();
  await settle();
  const closeWaitMs = Math.round(performance.now() - feedback);
  await sample("stopped", total);
  await edit(workloads.stack);
  await run();
  await sample("retry", total + 1);
  console.info(
    JSON.stringify({
      heapDeltaBytes: latest.heapBytes - baseline.heapBytes,
      nodeDelta: latest.nodes - baseline.nodes,
      workersAtFeedback,
      framesAtFeedback,
      closeWaitMs,
      recovered: true,
      launched,
    }),
  );
} finally {
  await browser.close();
}
