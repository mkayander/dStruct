// Run against the two development origins only. No user drafts, telemetry,
// free-form arguments, worker messages or captured values enter this report.
import { chromium, firefox, webkit } from "@playwright/test";
import assert from "node:assert/strict";

import { verifiedRun } from "./verified-run.mjs";
import { workloads } from "./workloads.mjs";

const [
  engine = "chromium",
  language = "javascript",
  task = "stack",
  count = "3",
  mode = "warm",
] = process.argv.slice(2);
const total = Number(count);
assert(["chromium", "firefox", "webkit"].includes(engine));
assert(["javascript", "python"].includes(language));
assert(Object.hasOwn(workloads, task));
assert(Number.isInteger(total) && total >= 1 && total <= 100);
assert(["warm", "prepared", "off", "selection"].includes(mode));
if (mode === "selection") assert(language === "python" && task === "stack");
const phone = process.argv.includes("--phone");
const browser = await { chromium, firefox, webkit }[engine].launch();
const page = await browser.newPage({
  serviceWorkers: "block",
  viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 940 },
});
const button = (name) => page.getByRole("button", { name, exact: true });
const active = new Set();
let lastClose = 0;
page.on("worker", (worker) => {
  if (!worker.url().startsWith("http://127.0.0.1:4174/")) return;
  active.add(worker);
  worker.on("close", () => {
    active.delete(worker);
    lastClose = Date.now();
  });
});
async function edit(fixture) {
  if (phone && (await button("Code").isVisible())) await button("Code").click();
  await page.getByLabel("Source code", { exact: true }).fill(fixture[language]);
  await page
    .getByLabel("Arguments · JSON array")
    .fill(JSON.stringify(fixture.args));
}
async function run(fixture, prepare) {
  let preparedMs;
  if (prepare) {
    if (phone && (await button("Code").isVisible()))
      await button("Code").click();
    const start = performance.now();
    await button("Prepare next run").click();
    await page.getByText("Ready", { exact: true }).waitFor({ timeout: 30000 });
    preparedMs = Math.round(performance.now() - start);
  }
  const metrics = await button("Run").evaluate(
    async (button, { cancel, write, line, trace, prepare }) => {
      const now = () => performance.now();
      const mark = (name) =>
        performance.getEntriesByName("sandbox-" + name).at(-1)?.startTime;
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const query = (selector) => document.querySelector(selector);
      const marks = {};
      const tasks = PerformanceObserver.supportedEntryTypes.includes("longtask")
        ? new PerformanceObserver(
            (list) => (marks.longTasks += list.getEntries().length),
          )
        : null;
      if (tasks) {
        marks.longTasks = 0;
        tasks.observe({ type: "longtask" });
      }
      const start = now();
      button.click();
      let stopped, done, first, draw;
      while (now() - start < 38000) {
        await frame();
        const elapsed = now() - start;
        const result = query("main output")?.textContent;
        const editor = query("[data-observed-cursor]");
        const canvas = editor?.querySelector("canvas");
        const source = query("[data-source-line]")?.dataset.sourceLine;
        const useful = query('[data-useful-step="true"]');
        const valid =
          useful?.getClientRects().length &&
          (!write ||
            (useful.textContent.includes(write) && Number(source) === line));
        if (trace && valid) {
          first ??= elapsed;
          if (
            canvas &&
            canvas.dataset.renderedCursor === editor.dataset.observedCursor
          )
            draw ??= elapsed;
        }
        if (
          cancel &&
          !stopped &&
          (mark("first-batch") >= start ||
            ((mark("ready") >= start || prepare || !trace) &&
              now() - Math.max(start, mark("ready") ?? start) > 500))
        ) {
          stopped = now();
          button.click();
        }
        if (
          stopped &&
          result === "Stopped" &&
          button.textContent.includes("Run")
        )
          marks.stopMs ??= Math.round(now() - stopped);
        if (
          result &&
          result !== "Running…" &&
          !query('iframe[title="Isolated execution"]') &&
          button.textContent.includes("Run")
        ) {
          done ??= elapsed;
          if (
            !cancel &&
            trace &&
            editor?.dataset.kind !== "text" &&
            !draw &&
            elapsed < done + 2500
          )
            continue;
          // Wait one more animation frame so reported paints survive a frame boundary.
          await frame();
          marks.renderPath = canvas?.dataset.renderer ?? "text";
          marks.steps = Number(query('input[aria-label="Step"]')?.max ?? 0);
          marks.match = cancel ? result === "Stopped" : false;
          break;
        }
      }
      tasks?.disconnect();
      for (const key of ["ready", "first-batch", "dispose"]) {
        const time = mark(key);
        if (time >= start) marks[key] = Math.round(time - start);
      }
      if (stopped) {
        marks.frameGoneMs = Math.round(done - (stopped - start));
        marks.stopEpoch = performance.timeOrigin + stopped;
      }
      if (first) marks.inspector = Math.round(first);
      if (draw) marks.scene = Math.round(draw);
      if (done) marks.done = Math.round(done);
      if (performance.memory) marks.jsHeap = performance.memory.usedJSHeapSize;
      return marks;
    },
    {
      cancel: !!fixture.cancel,
      prepare,
      write: fixture.write,
      line: fixture.line,
      trace: mode !== "off",
    },
  );
  if (!fixture.cancel) {
    metrics.match = await page
      .locator("main output")
      .evaluate(
        (element, { result, error }) =>
          error
            ? element.textContent.includes("expected")
            : element.textContent.endsWith("Result · " + result),
        fixture,
      );
  }
  metrics.preparedMs = preparedMs;
  metrics.closingWorkers = active.size;
  if (active.size) {
    await Promise.all(
      [...active].map((worker) =>
        worker.waitForEvent("close", { timeout: 6500 }).catch(() => {}),
      ),
    );
  }
  if (metrics.stopEpoch && lastClose >= metrics.stopEpoch)
    metrics.workerCloseMs = Math.round(lastClose - metrics.stopEpoch);
  delete metrics.stopEpoch;
  metrics.liveWorkers = active.size;
  metrics.frames = await page
    .locator('iframe[title="Isolated execution"]')
    .count();
  return metrics;
}

async function seek() {
  // The scene exposes the raw event index. Grouped Steps can span several events.
  await button("Details").click();
  assert.equal(await button("Details").getAttribute("aria-pressed"), "true");
  return page
    .getByRole("slider", { name: "Step", exact: true })
    .evaluate(async (slider) => {
      const timings = [];
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      for (let i = 0; i < 30; i++) {
        const target = i % 2 ? Number(slider.max) : 0;
        const start = performance.now();
        slider.value = String(target);
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        await frame();
        if (
          Number(
            document.querySelector("[data-observed-cursor]")?.dataset
              .observedCursor,
          ) !== target
        )
          throw Error("Stale seek");
        timings.push(performance.now() - start);
      }
      return timings;
    });
}
// Browser animation-frame cadence during actual playback. This is separate
// from renderer draw calls (idle paints are deliberately capped at 24 fps).
async function playback() {
  return button("Play").evaluate(async (control) => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const start = performance.now();
    let previous = start,
      frames = 0,
      slow = 0;
    control.click();
    while (performance.now() - start < 1800) {
      await frame();
      const now = performance.now();
      if (now - previous > 34) slow++;
      previous = now;
      frames++;
    }
    if (control.textContent.includes("Pause")) control.click();
    return {
      rafPerSecond: Math.round((1000 * frames) / (previous - start)),
      over34Ms: slow,
    };
  });
}
function p95(list) {
  const numbers = list
    .filter(Number.isFinite)
    .sort((left, right) => left - right);
  return numbers.length
    ? Math.round(numbers[Math.ceil(numbers.length * 0.95) - 1])
    : null;
}
try {
  console.info(
    JSON.stringify({
      engine,
      version: browser.version(),
      language,
      task,
      mode,
      viewport: page.viewportSize(),
      total,
    }),
  );
  // Loading a preference never prepares an interpreter. Keep the unprepared
  // baseline independent of time spent editing after a language click.
  await page.addInitScript((preferred) => {
    if (location.origin === "http://localhost:3113")
      localStorage.setItem("dstruct:studio-language", preferred);
  }, language);
  await page.goto("http://localhost:3113/playground?view=sandbox", {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  const reject = page.getByRole("button", { name: /reject non-essential/i });
  await page.addLocatorHandler(reject, () => reject.click());
  await button("JavaScript").waitFor();

  assert.equal(
    await button(
      language === "javascript" ? "JavaScript" : "Python",
    ).getAttribute("aria-pressed"),
    "true",
  );
  await button("Plain text").click();
  const fixture = workloads[task];
  await edit(fixture);
  if (mode === "prepared" || mode === "off")
    await page.getByText("Inputs, limits and runtime", { exact: true }).click();
  if (mode === "off") await button("Record steps").click();
  const rows = [];
  for (let i = 0; i < total; i++) {
    let selectedAt;
    if (mode === "selection") {
      if (phone && (await button("Code").isVisible()))
        await button("Code").click();
      selectedAt = performance.now();
      await button("Python").click();
      // Simulated time spent editing. Report it separately from Run latency.
      await edit(fixture);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    const leadMs = selectedAt && Math.round(performance.now() - selectedAt);
    const row = await run(fixture, mode === "prepared");
    if (leadMs) row.selectionLeadMs = leadMs;
    if (fixture.cancel) {
      await edit(workloads.stack);
      const recovery = await run(workloads.stack, false);
      row.recovered = verifiedRun(recovery, workloads.stack, mode);
      row.recoveryScene = recovery.scene;
      row.recoveryDone = recovery.done;
      row.recoveryWorkers = recovery.liveWorkers;
      row.recoveryFrames = recovery.frames;
      await edit(fixture);
    }
    console.info(JSON.stringify({ attempt: i + 1, ...row }));
    if (!verifiedRun(row, fixture, mode)) process.exitCode = 1;
    rows.push(row);
    if (!row.done) break;
  }
  const repeats = rows.slice(1);
  const fields = [
    "selectionLeadMs",
    "preparedMs",
    "ready",
    "first-batch",
    "dispose",
    "inspector",
    "scene",
    "done",
    "stopMs",
    "frameGoneMs",
    "workerCloseMs",
    "recoveryScene",
    "recoveryDone",
  ];
  const repeatedP95 = Object.fromEntries(
    fields.map((key) => [key, p95(repeats.map((row) => row[key]))]),
  );
  const seeks = !fixture.cancel && rows.at(-1)?.steps > 1 ? await seek() : [];
  if (seeks.length) await button("Steps").click();
  console.info(
    JSON.stringify({
      attempts: rows.length,
      verified: rows.filter((row) => verifiedRun(row, fixture, mode)).length,
      repeats: repeats.length,
      repeatedP95,
      seekMode: seeks.length ? "Details" : null,
      seekP95: p95(seeks),
      playback:
        seeks.length && rows.at(-1)?.steps >= 5 ? await playback() : null,
      useful: rows.filter((row) => row.inspector).length,
      visual: rows.filter((row) => row.scene).length,
    }),
  );
} finally {
  await browser.close();
}
