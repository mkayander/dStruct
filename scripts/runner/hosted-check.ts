import { expect, type Page, test } from "@playwright/test";
import { build } from "esbuild";

import type { execute } from "../../src/features/sandbox/client";
import {
  PROTOCOL_VERSION,
  responseSchema,
} from "../../src/features/sandbox/protocol";

const runner = "https://dstruct-runner.vercel.app";
const app = "https://dstruct.pro";
test.skip(
  process.env.DSTRUCT_HOSTED_SMOKE !== "1",
  "Explicit hosted smoke only",
);
for (const isolated of [false, true])
  for (const language of ["javascript", "python"] as const) {
    test(
      (isolated ? "synthetic isolated parent" : "live gated parent") +
        " with deployed " +
        language +
        " worker",
      async ({ page, context, browserName }) => {
        if (isolated) {
          // Only this empty test document gets the prospective headers. Fetch
          // every runner asset from the real deployment with its actual policy.
          await isolateParent(page);
        }
        const requests: Promise<boolean>[] = [];
        page.on("request", (request) => {
          if (new URL(request.url()).origin !== runner) return;
          requests.push(
            request
              .allHeaders()
              .then(
                (headers) =>
                  !headers.cookie && !headers.authorization && !headers.referer,
              ),
          );
        });
        await page.goto(app, { waitUntil: "domcontentloaded" });
        expect(new URL(page.url()).origin).toBe(app);
        if (isolated)
          expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
        for (const mode of language === "python"
          ? ["stop", "fresh", "sum"]
          : ["stop", "sum"]) {
          const cancel = mode === "stop";
          // Worker observations are available reliably in Chromium.
          const closed =
            isolated && cancel && browserName === "chromium"
              ? page
                  .waitForEvent("worker", (worker) =>
                    worker.url().startsWith(runner + "/" + language + ".js"),
                  )
                  .then((worker) =>
                    worker.waitForEvent("close", { timeout: 45000 }),
                  )
                  .then(
                    () => Date.now(),
                    () => Number.POSITIVE_INFINITY,
                  )
              : null;
          const result = await page.evaluate(
            async ({ runner, language, cancel, version, isolated, mode }) => {
              let stopTime = 0;
              const iframe = document.createElement("iframe");
              iframe.sandbox.add("allow-scripts", "allow-same-origin");
              iframe.referrerPolicy = "no-referrer";
              if (isolated) iframe.allow = "cross-origin-isolated " + runner;
              iframe.hidden = true;
              const id = crypto.randomUUID();
              const messages: unknown[] = [];
              const channel = new MessageChannel();
              try {
                const interruptible = await new Promise<boolean>(
                  (resolve, reject) => {
                    const timer = setTimeout(
                      () => reject(new Error("No compatible handshake")),
                      35000,
                    );
                    window.addEventListener("message", function ready(event) {
                      if (
                        event.source !== iframe.contentWindow ||
                        event.origin !== runner ||
                        event.data?.type !== "ready" ||
                        event.data.language !== language ||
                        event.data?.version !== version
                      )
                        return;
                      window.removeEventListener("message", ready);
                      clearTimeout(timer);
                      if (typeof event.data.interruptible !== "boolean") {
                        reject(new Error("Missing worker capability"));
                        return;
                      }
                      resolve(event.data.interruptible);
                    });
                    iframe.src = runner + "/#" + language;
                    document.body.append(iframe);
                  },
                );
                if (interruptible !== isolated) {
                  // Never send even the synthetic job on a refused isolated path.
                  return { id, messages, stopTime, interruptible };
                }
                await new Promise<void>((resolve, reject) => {
                  const timer = setTimeout(
                    () => reject(new Error("No worker result")),
                    40000,
                  );
                  channel.port1.onmessage = (event) => {
                    if (
                      cancel &&
                      !messages.length &&
                      event.data?.type === "batch"
                    ) {
                      stopTime = Date.now();
                      channel.port1.postMessage({ type: "cancel" });
                    }
                    messages.push(event.data);
                    if (messages.length > 257) {
                      clearTimeout(timer);
                      reject(new Error("Unbounded response"));
                      return;
                    }
                    if (event.data?.type !== "batch") {
                      clearTimeout(timer);
                      resolve();
                    }
                  };
                  const job = {
                    id,
                    version,
                    language,
                    code:
                      mode === "fresh"
                        ? "def total(nums):\n    return fixture"
                        : cancel
                          ? language === "javascript"
                            ? "function total(nums){globalThis.fixture=42;while(true){nums[0]++}}"
                            : "fixture=42\ndef total(nums):\n    while True:\n        nums[0]+=1"
                          : language === "javascript"
                            ? "function total(nums) { if([typeof fixture, typeof fetch, typeof indexedDB, typeof postMessage, typeof Worker].some(kind=>kind!=='undefined'))return -1;let sum = 0; for(const n of nums) sum += n; return sum; }"
                            : "def total(nums):\n    return sum(nums)",
                    entry: "total",
                    input: "[[2,3,7]]",
                    stdin: "",
                  };
                  // A stale protocol version must leave the single job slot untouched.
                  const stale = new MessageChannel();
                  stale.port1.onmessage = () =>
                    reject(new Error("Accepted stale job"));
                  iframe.contentWindow!.postMessage(
                    { ...job, version: 2 },
                    runner,
                    [stale.port2],
                  );
                  iframe.contentWindow!.postMessage(job, runner, [
                    channel.port2,
                  ]);
                });
                return { id, messages, stopTime, interruptible };
              } finally {
                channel.port1.close();
                iframe.remove();
              }
            },
            {
              runner,
              language,
              cancel,
              version: PROTOCOL_VERSION,
              isolated,
              mode,
            },
          );
          expect(result.interruptible).toBe(isolated);
          if (closed) {
            expect(result.stopTime).toBeGreaterThan(0);
            expect((await closed) - result.stopTime).toBeLessThan(1500);
          }
          let count = 0;
          const replies = result.messages.map((item) =>
            responseSchema.parse(item),
          );
          for (const reply of replies) {
            expect(reply.id).toBe(result.id);
            if (reply.type === "batch") {
              expect(reply.start).toBe(count);
              count += reply.events.length;
            }
          }
          if (mode === "fresh") {
            expect(replies.at(-1)).toMatchObject({
              type: "error",
              message: expect.stringContaining("NameError"),
            });
            continue;
          }
          expect(count).toBeGreaterThan(0);
          if (cancel) {
            expect(replies.at(-1)).toMatchObject({
              type: "error",
              message: "Cancelled",
            });
            continue;
          }
          expect(replies.at(-1)).toMatchObject({
            type: "done",
            value: "12",
            limited: false,
          });
        }
        expect(requests.length).toBeGreaterThan(2);
        expect((await Promise.all(requests)).every(Boolean)).toBe(true);
        expect(await context.cookies(runner)).toEqual([]);
        const storage = await context.storageState({ indexedDB: true });
        expect(
          storage.origins.filter((item) => item.origin === runner),
        ).toEqual([]);
      },
    );
  }

async function isolateParent(page: Page) {
  await page.route(app + "/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Execution test</title><body></body>",
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "require-corp",
        "Permissions-Policy": 'cross-origin-isolated=(self "' + runner + '")',
      },
    }),
  );
}

// Bundle the same supervisor used by the app. Simulate permission only in
// this disposable browser, leaving the deployed API and runner untouched.
for (const language of ["javascript", "python"] as const) {
  test("client admission and disposal for " + language, async ({ page }) => {
    await isolateParent(page);
    const endpoint = app + "/api/sandbox/availability";
    const live = await page.request.get(endpoint);
    // Pin the expected rollout explicitly. A rollback must restore a 404.
    const beta = process.env.DSTRUCT_EXPECT_JS_BETA === "1";
    const python = process.env.DSTRUCT_EXPECT_PYTHON_BETA === "1";
    const tracing = process.env.DSTRUCT_EXPECT_TRACE === "1";
    expect(live.status()).toBe(beta || python ? 200 : 404);
    expect(await live.json()).toEqual({
      version: PROTOCOL_VERSION,
      languages: [
        ...(beta ? ["javascript"] : []),
        ...(python ? ["python"] : []),
      ],
      tracing,
      graphics: process.env.DSTRUCT_EXPECT_GRAPHICS === "1",
    });
    expect(live.headers()["cache-control"]).toContain("no-store");
    const bundle = await build({
      entryPoints: ["src/features/sandbox/client.ts"],
      bundle: true,
      format: "iife",
      globalName: "supervisor",
      platform: "browser",
      write: false,
    });
    let approved = false;
    const checks: string[] = [];
    await page.route(endpoint, (route) => {
      checks.push(route.request().method());
      return route.fulfill({
        status: approved ? 200 : 404,
        json: {
          version: PROTOCOL_VERSION,
          languages: approved ? [language] : [],
          tracing: false,
          graphics: false,
        },
      });
    });
    await page.goto(app);
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
    for (approved of [false, true]) {
      const outcome = await page.evaluate(
        async ({ language, version, runner }) => {
          const { supervisor } = window as unknown as {
            supervisor: { execute: typeof execute };
          };
          let sent = false;
          let capability: boolean | undefined;
          const ready = (event: MessageEvent) => {
            if (
              event.origin === runner &&
              event.data?.type === "ready" &&
              event.data.language === language
            )
              capability = event.data.interruptible;
          };
          window.addEventListener("message", ready);
          let result: string;
          try {
            const reply = await supervisor.execute(
              {
                language,
                version,
                id: crypto.randomUUID(),
                entry: "total",
                input: "[[2,3,7]]",
                stdin: "",
                trace: false,
                code:
                  language === "javascript"
                    ? "function total(nums){return nums.reduce((sum,value)=>sum+value,0)}"
                    : "def total(nums):\n    return sum(nums)",
              },
              new AbortController().signal,
              () => {},
              {
                onStart: () => {
                  sent = true;
                },
              },
            );
            result = reply.value;
          } catch (error) {
            result = String(error);
          } finally {
            window.removeEventListener("message", ready);
          }
          return { sent, capability, result };
        },
        { language, version: PROTOCOL_VERSION, runner },
      );
      expect(typeof outcome.capability).toBe("boolean");
      expect(outcome.capability).toBe(true);
      expect(outcome.sent).toBe(approved && outcome.capability);
      if (!approved)
        expect(outcome.result).toContain("Sandbox settings changed");
      else expect(outcome.result).toBe("12");
      await expect(page.locator("iframe")).toHaveCount(0);
    }
    expect(checks).toEqual(["GET", "GET"]);
  });
}
