import { expect, test } from "@playwright/test";

import { responseSchema } from "../../src/features/sandbox/protocol";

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
      const result = await page.evaluate(
        async ({ runner, language }) => {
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
                20000,
              );
              window.addEventListener("message", function ready(event) {
                if (
                  event.source !== iframe.contentWindow ||
                  event.origin !== runner ||
                  event.data?.type !== "ready" ||
                  event.data?.version !== 1
                )
                  return;
                window.removeEventListener("message", ready);
                clearTimeout(timer);
                resolve();
              });
              iframe.src = runner;
              document.body.append(iframe);
            });
            await new Promise<void>((resolve, reject) => {
              const timer = setTimeout(
                () => reject(new Error("No worker result")),
                40000,
              );
              channel.port1.onmessage = (event) => {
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
              iframe.contentWindow!.postMessage(
                {
                  id,
                  version: 1,
                  language,
                  code:
                    language === "javascript"
                      ? "function total(nums) { let sum = 0; for(const n of nums) sum += n; return sum; }"
                      : "def total(nums):\n    return sum(nums)",
                  entry: "total",
                  input: "[[2,3,7]]",
                  stdin: "",
                },
                runner,
                [channel.port2],
              );
            });
            return { id, messages };
          } finally {
            channel.port1.close();
            iframe.remove();
          }
        },
        { runner, language },
      );
      let count = 0;
      const replies = result.messages.map((item) => responseSchema.parse(item));
      for (const reply of replies) {
        expect(reply.id).toBe(result.id);
        if (reply.type === "batch") {
          expect(reply.start).toBe(count);
          count += reply.events.length;
        }
      }
      expect(count).toBeGreaterThan(0);
      expect(replies.at(-1)).toMatchObject({
        type: "done",
        value: "12",
        limited: false,
      });
      expect(requests.length).toBeGreaterThan(2);
      expect((await Promise.all(requests)).every(Boolean)).toBe(true);
      expect(await context.cookies(runner)).toEqual([]);
    },
  );
}
