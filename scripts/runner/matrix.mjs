/** Diagnostic only. Runs pinned, public dStruct examples through the browser
 * client on loopback. Node only selects fixtures and aggregates measurements.
 * Never evaluate snippets here or print guest input, output or stack traces. */
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

import { timing } from "./matrix-summary.mjs";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const dump = await readFile(
  new URL("../../public-dumps/main.json", import.meta.url),
  "utf8",
).then((text) => text.replaceAll("\r\n", "\n"));
assert.equal(
  digest(dump),
  "e79f9009ea274884e58b6a7cb5a425c711ce2f5209b231d3d6ad9100725d0a37",
  "Review the new fixture pool before updating this benchmark",
);
const catalog = JSON.parse(dump);
const rank = (left, right) =>
  left.order - right.order || left.id.localeCompare(right.id);
const sample = [];
for (const project of Object.values(catalog.projects)) {
  if (project.isPublic !== true) continue;
  const member = (item) => item.projectId === project.id;
  const example = Object.values(catalog.testCases).filter(member).sort(rank)[0];
  const solution = Object.values(catalog.solutions)
    .filter(member)
    .sort(rank)[0];
  const entry = solution?.pythonCode?.match(/^def\s+(\w+)\(/m)?.[1];
  if (!example?.args || !entry || !solution.code) continue;
  const args = Object.values(example.args).sort(rank);
  if (
    !args.every((item) =>
      ["number", "array", "matrix", "string"].includes(item.type),
    )
  )
    continue;
  let input;
  try {
    input = JSON.stringify(args.map((item) => JSON.parse(item.input)));
  } catch {
    continue;
  }
  if (input.length > 8192) continue;
  sample.push({
    key: digest(project.id),
    input,
    javascript: { code: solution.code, entry: "" },
    python: { code: solution.pythonCode, entry },
  });
}
const fixtures = sample
  .sort((left, right) => left.key.localeCompare(right.key))
  .slice(0, 50);
assert.equal(fixtures.length, 50);
// A reviewed catalog refresh must also preserve the actual comparison set.
const sampleDigest = digest(JSON.stringify(fixtures));
assert.equal(
  sampleDigest,
  "7cee99a12b8e19d9e63e366be56961188fddcd65c085e09dc146c318290d1b4f",
  "Review changes to the historical comparison set before running it",
);
console.info("Public history diagnostic", sampleDigest);
if (process.argv.includes("--list")) process.exit(0);

const { server } = await import("./serve.mjs");
const parent = createServer((request, response) => {
  response.setHeader("Content-Type", "text/html");
  response.end("<!doctype html><body></body>");
});
let browser;
try {
  if (!server.listening) await once(server, "listening");
  parent.listen(3113, "127.0.0.1");
  await once(parent, "listening");
  const script = await build({
    stdin: {
      contents:
        'export {compareFailures} from "../../../scripts/runner/matrix-summary.mjs"; export {execute} from "./client"; export {PROTOCOL_VERSION} from "./protocol"; export {replay} from "./replay";',
      resolveDir: fileURLToPath(
        new URL("../../src/features/sandbox/", import.meta.url),
      ),
      loader: "ts",
    },
    platform: "browser",
    format: "iife",
    globalName: "client",
    bundle: true,
    write: false,
  });
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  const page = await browser.newPage({ serviceWorkers: "block" });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["http://localhost:3113", "http://127.0.0.1:4174"].includes(
      url.origin,
    ) &&
      !url.search &&
      route.request().method() === "GET"
      ? route.continue()
      : route.abort();
  });
  await page.goto("http://localhost:3113");
  await page.addScriptTag({ content: script.outputFiles[0].text });
  console.info("Chromium", browser.version());
  const helpers = process.argv.includes("--helpers");
  console.info("dStruct helpers", helpers);
  for (const language of helpers ? ["javascript"] : ["javascript", "python"]) {
    const rows = [];
    for (const fixture of fixtures) {
      const row = await page.evaluate(
        async (job) => {
          async function run(trace) {
            const start = performance.now();
            let failure,
              sent,
              first,
              changed = false;
            const events = [];
            const result = await window.client
              .execute(
                {
                  ...job,
                  version: window.client.PROTOCOL_VERSION,
                  stdin: "",
                  id: crypto.randomUUID(),
                  trace,
                },
                new AbortController().signal,
                (batch) => {
                  first ??= performance.now();
                  events.push(...batch);
                },
                {
                  onStart: () => {
                    sent = performance.now();
                  },
                },
              )
              .catch((error) => {
                failure = error;
                return null;
              });
            const ended = performance.now();
            changed = window.client
              .replay(events)
              .some(
                (step) =>
                  step.event.line &&
                  step.changes.some(
                    (change) =>
                      change.kind === "mutate" || change.kind === "assign",
                  ),
              );
            return {
              result,
              failure,
              changed,
              boot: sent - start,
              first: first - sent,
              elapsed: ended - sent,
            };
          }
          const baseline = await run(false);
          const recorded = await run(true);
          const { result, changed, boot, first, elapsed } = recorded;
          const reference = baseline.result;
          const complete =
            result &&
            reference &&
            !/("\$cut":true|"more":true|"\$type":)/.test(
              result.value +
                result.argumentsAfter +
                reference.value +
                reference.argumentsAfter,
            );
          const match =
            !!result &&
            !!reference &&
            reference.value === result.value &&
            reference.argumentsAfter === result.argumentsAfter;
          return {
            ok: !!result,
            baseline: !!reference,
            failures: window.client.compareFailures(baseline, recorded),
            match,
            complete: !!complete,
            limited: !!result?.limited,
            changed,
            boot,
            first,
            elapsed,
            removed: !document.querySelector("iframe"),
          };
        },
        { language, helpers, input: fixture.input, ...fixture[language] },
      );
      assert(row.removed, "Leaked execution frame");
      rows.push(row);
      console.info(language, rows.length, JSON.stringify(row));
    }
    const boot = timing(rows, "boot");
    const first = timing(rows, "first");
    const execution = timing(rows, "elapsed");
    console.info(
      "Summary",
      language,
      JSON.stringify({
        attempts: rows.length,
        returned: rows.filter((row) => row.ok).length,
        baselineReturned: rows.filter((row) => row.baseline).length,
        matchingPreviews: rows.filter((row) => row.match).length,
        matchingComplete: rows.filter((row) => row.complete && row.match)
          .length,
        changedBinding: rows.filter((row) => row.changed).length,
        changedAndReturned: rows.filter((row) => row.ok && row.changed).length,
        differentOutcomes: rows.filter(
          (row) =>
            row.ok !== row.baseline ||
            (row.ok && !row.match) ||
            row.failures === "different",
        ).length,
        bothRejected: rows.filter((row) => !row.ok && !row.baseline).length,
        differentFailures: rows.filter((row) => row.failures === "different")
          .length,
        unknownFailures: rows.filter((row) => row.failures === "unknown")
          .length,
        limited: rows.filter((row) => row.limited).length,
        bootP95: boot.p95,
        bootSamples: boot.count,
        firstEventAfterSendP95: first.p95,
        firstEventAfterSendSamples: first.count,
        executionP95: execution.p95,
        executionSamples: execution.count,
      }),
    );
  }
} finally {
  await browser?.close();
  parent.close();
  server.close();
}
