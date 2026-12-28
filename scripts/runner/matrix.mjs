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

const digest = (value) => createHash("sha256").update(value).digest("hex");
const dump = await readFile(
  new URL("../../public-dumps/main.json", import.meta.url),
);
assert.equal(
  digest(dump),
  "671bdea62e83dfc67fed2ac12bfc1b5a3818a23f92254ff13d873602c3ddd9bf",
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
console.info("Public history diagnostic", digest(JSON.stringify(fixtures)));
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
    entryPoints: [
      fileURLToPath(
        new URL("../../src/features/sandbox/client.ts", import.meta.url),
      ),
    ],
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
            let sent,
              first,
              changed = false;
            const previous = new Map();
            const result = await window.client
              .execute(
                {
                  ...job,
                  version: 2,
                  stdin: "",
                  id: crypto.randomUUID(),
                  trace,
                },
                new AbortController().signal,
                (batch) => {
                  first ??= performance.now();
                  for (const step of batch) {
                    if (
                      step.kind !== "line" ||
                      !step.line ||
                      step.line > job.code.split("\n").length
                    )
                      continue;
                    const locals = JSON.parse(step.value).fields ?? {};
                    for (const [name, value] of Object.entries(locals)) {
                      const key = step.scope + "." + name;
                      const current = JSON.stringify(value, (field, item) =>
                        field === "$id" ? undefined : item,
                      );
                      if (
                        previous.has(key) &&
                        previous.get(key) !== current &&
                        !current.includes('"$cut"')
                      )
                        changed = true;
                      previous.set(key, current);
                    }
                  }
                },
                {
                  onStart: () => {
                    sent = performance.now();
                  },
                },
              )
              .catch(() => null);
            return {
              result,
              changed,
              boot: sent - start,
              first: first - sent,
              elapsed: performance.now() - sent,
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
    const p95 = (field) => {
      const samples = rows
        .map((row) => row[field])
        .filter(Number.isFinite)
        .sort((left, right) => left - right);
      return Math.round(samples[Math.ceil(samples.length * 0.95) - 1] ?? 0);
    };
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
        limited: rows.filter((row) => row.limited).length,
        bootP95: p95("boot"),
        firstEventAfterSendP95: p95("first"),
        executionP95: p95("elapsed"),
      }),
    );
  }
} finally {
  await browser?.close();
  parent.close();
  server.close();
}
