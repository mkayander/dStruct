// node scripts/runner/stop-cpu.mjs javascript|python [5] [both|isolated|fallback]
// Disposable Chromium only. No raw traces or URLs are written to disk.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { once } from "node:events";

import { workloads } from "./workloads.mjs";

const [language = "javascript", count = "5", mode = "both"] =
  process.argv.slice(2);
const total = Number(count);
assert(["javascript", "python"].includes(language));
assert(Number.isInteger(total) && total >= 1 && total <= 31);
assert(["both", "isolated", "fallback"].includes(mode));
const app = "http://localhost:3113";
const runner = "http://127.0.0.1:4174";
const workerURL = runner + "/" + language + ".js";

function measure(events) {
  function unique(name) {
    const matches = events.filter((event) => event.name === name);
    assert.equal(matches.length, 1, "Expected one " + name);
    return matches[0];
  }
  const worker = unique("TracingSessionIdForWorker");
  const batch = unique("sandbox-first-batch").ts;
  const stop = unique("guest-stop-pressed").ts;
  // Only the synchronous execution callback spans both the first observable
  // batch and Stop. Never sum nested tasks or unrelated renderer CPU.
  const tasks = events.filter(
    (event) =>
      event.name === "HandlePostMessage" &&
      event.pid === worker.pid &&
      event.tid === worker.tid &&
      event.ts <= batch &&
      batch <= stop &&
      event.ts + event.dur >= stop,
  );
  assert.equal(
    tasks.length,
    1,
    "No unique completed worker task spanning Stop",
  );
  const { ts, dur, tdur } = tasks[0];
  assert(
    Number.isFinite(tdur) && tdur > 0,
    "Chromium did not provide thread CPU time",
  );
  const before = stop - ts;
  const after = dur - before;
  // tdur measures CPU across the whole handler. A single thread can spend
  // at most one CPU-ms per wall-ms on each side. Bound the split instead of
  // assuming 100% utilization. Clock precision and tracing add uncertainty.
  const ms = (value) => Math.round(value / 100) / 10;
  return {
    batchToStopMs: ms(stop - batch),
    handlerCpuMs: ms(tdur),
    handlerWallMs: ms(dur),
    stopToHandlerEndMs: ms(after),
    postStopCpuMinMs: Math.max(0, Math.floor((tdur - before) / 1000)),
    postStopCpuMaxMs: Math.ceil(Math.min(tdur, after) / 1000),
  };
}

async function trial(page, cdp, isolated, control) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const events = [];
  function collect({ value }) {
    for (const { name, args, ts, dur, tdur, pid, tid } of value) {
      if (
        (name === "TracingSessionIdForWorker" &&
          args.data?.url === workerURL) ||
        name === "sandbox-first-batch" ||
        name === "guest-stop-pressed" ||
        (name === "HandlePostMessage" && dur)
      )
        events.push({ name, ts, dur, tdur, pid, tid });
    }
  }
  cdp.on("Tracing.dataCollected", collect);
  await cdp.send("Tracing.start", {
    categories:
      "-*,devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing",
    transferMode: "ReportEvents",
  });
  await button("Prepare next run").click();
  await page.getByText("Ready", { exact: true }).waitFor({ timeout: 35000 });
  const workers = page.workers().filter((worker) => worker.url() === workerURL);
  assert.equal(workers.length, 1, "Expected exactly one prepared runner");
  const [worker] = workers;
  const frame = page.frame({ url: (url) => url.origin === runner });
  assert(frame);
  assert.equal(await frame.evaluate(() => crossOriginIsolated), isolated);
  assert.equal(await worker.evaluate(() => crossOriginIsolated), isolated);
  await Promise.all([
    worker.waitForEvent("close", { timeout: 10000 }),
    button("Run").evaluate(async (run, hold) => {
      performance.clearMarks("sandbox-first-batch");
      run.click();
      const start = performance.now();
      while (!performance.getEntriesByName("sandbox-first-batch").length) {
        if (performance.now() - start > 4000) throw Error("No execution batch");
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      if (hold) await new Promise((resolve) => setTimeout(resolve, 350));
      if (run.textContent.trim() !== "Stop")
        throw Error("Run is no longer active");
      performance.mark("guest-stop-pressed");
      run.click();
    }, control),
  ]);
  await page.getByText("Stopped", { exact: true }).waitFor();
  await page
    .locator('iframe[title="Isolated execution"]')
    .waitFor({ state: "detached" });
  const finished = once(cdp, "Tracing.tracingComplete");
  await cdp.send("Tracing.end");
  const [result] = await finished;
  cdp.off("Tracing.dataCollected", collect);
  assert(!result.dataLossOccurred, "Incomplete trace");
  return measure(events);
}

async function compare(isolated) {
  const browser = await chromium.launch();
  try {
    const cdp = await browser.newBrowserCDPSession();
    const page = await browser.newPage({
      serviceWorkers: "block",
      viewport: { width: 1400, height: 940 },
    });
    // Keep both profiles local.
    await page.route(/^https?:/, async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== app && url.origin !== runner) return route.abort();
      return route.continue();
    });
    if (!isolated) {
      // Control: deny isolation to the runner frame only. The same parent
      // remains isolated. The frame and worker must report their real state.
      await page.addInitScript(() => {
        if (location.origin !== "http://localhost:3113") return;
        const proto = HTMLIFrameElement.prototype;
        const descriptor = Object.getOwnPropertyDescriptor(proto, "allow");
        Object.defineProperty(proto, "allow", {
          ...descriptor,
          set(value) {
            descriptor.set.call(
              this,
              value === "cross-origin-isolated http://127.0.0.1:4174"
                ? "cross-origin-isolated 'none'"
                : value,
            );
          },
        });
      });
    }
    await page.addInitScript((preferred) => {
      if (location.origin === "http://localhost:3113")
        localStorage.setItem("dstruct:studio-language", preferred);
    }, language);
    const reject = page.getByRole("button", { name: /reject non-essential/i });
    await page.addLocatorHandler(reject, () => reject.click());
    await page.goto(app + "/playground?view=sandbox", {
      waitUntil: "domcontentloaded",
    });
    assert.equal(await page.evaluate(() => crossOriginIsolated), true);
    await page.getByRole("button", { name: "Plain text", exact: true }).click();
    await page
      .getByLabel("Source code", { exact: true })
      .fill(workloads.stop[language]);
    await page.getByLabel("Arguments · JSON array").fill("[]");
    await page.getByText("Inputs, limits and runtime", { exact: true }).click();
    console.info(
      JSON.stringify({
        version: browser.version(),
        language,
        isolated,
        total,
        scope:
          "Dedicated runner thread executing the message handler. Excludes bootstrap, teardown and other threads. Post-Stop CPU split is estimated. Parent isolated in both modes. Nearest-rank p95 is the maximum below 20 samples.",
      }),
    );
    const rows = [];
    // The control deliberately leaves the same busy loop running for 350 ms
    // after the first batch. Exclude it from all repeated-run percentiles.
    for (let i = 0; i <= total; i++) {
      const row = await trial(page, cdp, isolated, i === 0);
      console.info(JSON.stringify({ sample: i, control: i === 0, ...row }));
      if (i === 0)
        assert(
          row.batchToStopMs >= 340 && row.handlerCpuMs >= 100,
          "Busy control failed",
        );
      else rows.push(row);
    }
    const p95 = Object.fromEntries(
      Object.keys(rows[0]).map((key) => {
        const sorted = rows
          .map((row) => row[key])
          .sort((left, right) => left - right);
        return [key, sorted[Math.ceil(total * 0.95) - 1]];
      }),
    );
    console.info(JSON.stringify({ language, isolated, total, p95 }));
  } finally {
    await browser.close();
  }
}

if (mode !== "fallback") await compare(true);
if (mode !== "isolated") await compare(false);
