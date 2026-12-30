import { expect, test } from "@playwright/test";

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
          await page.route(app + "/", (route) =>
            route.fulfill({
              contentType: "text/html",
              body: "<!doctype html><title>Execution test</title><body></body>",
              headers: {
                "Cross-Origin-Opener-Policy": "same-origin",
                "Cross-Origin-Embedder-Policy": "require-corp",
                "Permissions-Policy":
                  'cross-origin-isolated=(self "' + runner + '")',
              },
            }),
          );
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
        for (const cancel of [true, false]) {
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
            async ({ runner, language, cancel, version, isolated }) => {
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
                    code: cancel
                      ? language === "javascript"
                        ? "function total(nums){globalThis.fixture=42;while(true){nums[0]++}}"
                        : "def total(nums):\n    global fixture\n    fixture=42\n    while True:\n        nums[0]+=1"
                      : language === "javascript"
                        ? "function total(nums) { if([typeof fixture, typeof fetch, typeof indexedDB, typeof postMessage, typeof Worker].some(kind=>kind!=='undefined'))return -1;let sum = 0; for(const n of nums) sum += n; return sum; }"
                        : "def total(nums):\n    assert 'fixture' not in globals()\n    return sum(nums)",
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
            { runner, language, cancel, version: PROTOCOL_VERSION, isolated },
          );
          if (isolated && !result.interruptible && browserName === "webkit") {
            expect(result.messages).toEqual([]);
            test.skip(
              true,
              "WebKit declined shared memory in the cross-site frame. Hosted execution remains unavailable.",
            );
          }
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
