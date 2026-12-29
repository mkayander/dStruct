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
for (const language of ["javascript", "python"] as const) {
  test(
    "trusted fixture through the deployed " + language + " worker",
    async ({ page, context }) => {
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
      for (const cancel of [true, false]) {
        const result = await page.evaluate(
          async ({ runner, language, cancel, version }) => {
            const iframe = document.createElement("iframe");
            iframe.sandbox.add("allow-scripts", "allow-same-origin");
            iframe.referrerPolicy = "no-referrer";
            iframe.hidden = true;
            const id = crypto.randomUUID();
            const messages: unknown[] = [];
            const channel = new MessageChannel();
            try {
              await new Promise<void>((resolve, reject) => {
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
                  resolve();
                });
                iframe.src = runner + "/#" + language;
                document.body.append(iframe);
              });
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
                  )
                    channel.port1.postMessage({ type: "cancel" });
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
                iframe.contentWindow!.postMessage(job, runner, [channel.port2]);
              });
              return { id, messages };
            } finally {
              channel.port1.close();
              iframe.remove();
            }
          },
          { runner, language, cancel, version: PROTOCOL_VERSION },
        );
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
      expect(storage.origins.filter((item) => item.origin === runner)).toEqual(
        [],
      );
    },
  );
}
