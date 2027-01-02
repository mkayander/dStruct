import { chromium, firefox, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";

import { runnerAssets } from "./assets.mjs";

const app = createServer((request, response) => {
  response.writeHead(200, {
    "Content-Type": "text/html",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
    "Permissions-Policy": 'cross-origin-isolated=(self "' + origin + '")',
  });
  response.end("<!doctype html><body></body>");
});
app.listen(0, "127.0.0.1");
await once(app, "listening");
const parent = "http://127.0.0.1:" + app.address().port;
const { files, framePolicy } = await runnerAssets(parent);
const server = createServer((request, response) => {
  const item = files.get(request.url);
  if (
    !item ||
    request.headers.host !== new URL(origin).host ||
    request.headers.cookie ||
    request.headers.authorization
  ) {
    response.writeHead(403).end();
    return;
  }
  const [type, body, policy] = item;
  response.writeHead(200, {
    "Content-Type": type,
    "Cross-Origin-Embedder-Policy": "require-corp",
    "Cross-Origin-Resource-Policy":
      request.url === "/" ? "cross-origin" : "same-origin",
    "Content-Security-Policy": policy ?? framePolicy,
  });
  response.end(body);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage();
      page.on("pageerror", (error) => console.log(error.message));
      await page.goto(parent);
      assert(await page.evaluate(() => crossOriginIsolated));
      const cases = [
        ["def solve():\n    import os\n    return 0", /unsupported Import/],
        [
          "def solve():\n    return len(bytearray(144*1024*1024))",
          /MemoryError/,
        ],
        ["def solve():\n    return len(bytearray(1024*1024))", "1048576"],
        ["def solve():\n    raise ValueError('x'*20000)", /^ValueError: x/],
        ["def solve():\n    while True: pass", /Cancelled/],
        ["def solve():\n    return sum(range(1000000000))", /Cancelled/],
        [
          "from collections import deque\ndef solve():\n    queue=deque([7,5])\n    return queue.popleft()+queue.pop()",
          "12",
        ],
        ...[
          "max(range(1000000000))",
          "min(range(1000000000))",
          "all(range(1,1000000000))",
          "any(0 for _ in range(1000000000))",
        ].map((expression) => [
          "def solve():\n    return " + expression,
          /Cancelled/,
        ]),
        ...[true, false].map((trace) => [
          "from collections import Counter, defaultdict\nfrom bisect import bisect_right as locate\nfrom heapq import heapreplace\ndef solve() -> int:\n    data: list[int] = [1,2,3]\n    groups = defaultdict(list)\n    groups[0].append(Counter('ababa').most_common(1)[0][1])\n    return groups[0][0] + locate(data, 2) + heapreplace(data, 4)",
          "6",
          trace,
        ]),
        ["def solve():\n    return sum([3,5,7])", "15", false],
      ];
      for (const [code, expected, trace = true] of cases) {
        const cancel = String(expected) === "/Cancelled/";
        const reply = await page.evaluate(
          ({ origin, code, cancel, trace }) =>
            new Promise((resolve, reject) => {
              const frame = document.createElement("iframe");
              frame.sandbox.add("allow-scripts", "allow-same-origin");
              frame.referrerPolicy = "no-referrer";
              frame.allow = "cross-origin-isolated " + origin;
              frame.src = origin + "/#python";
              const timeout = setTimeout(
                () => reject(Error("Runner deadline")),
                35000,
              );
              window.onmessage = (event) => {
                if (
                  event.source !== frame.contentWindow ||
                  event.origin !== origin
                )
                  return;
                if (
                  event.data.pythonProfile !== "algorithms-v1" ||
                  event.data.interruptible !== true
                )
                  return reject(Error(JSON.stringify(event.data)));
                const channel = new MessageChannel();
                let stopped = false;
                channel.port1.onmessage = ({ data }) => {
                  if (data.type === "batch") {
                    if (!trace) reject(Error("Unexpected recording"));
                    if (cancel && !stopped) {
                      stopped = true;
                      setTimeout(
                        () => channel.port1.postMessage({ type: "cancel" }),
                        70,
                      );
                    }
                    return;
                  }
                  clearTimeout(timeout);
                  frame.remove();
                  resolve(data);
                };
                frame.contentWindow.postMessage(
                  {
                    id: crypto.randomUUID(),
                    language: "python",
                    code,
                    entry: "solve",
                    input: "[]",
                    stdin: "",
                    version: 3,
                    trace,
                  },
                  origin,
                  [channel.port2],
                );
              };
              document.body.append(frame);
            }),
          { origin, code, cancel, trace },
        );
        console.log(
          engine.name(),
          browser.version(),
          reply.type,
          (reply.value ?? reply.message).slice(0, 65),
        );
        if (expected instanceof RegExp) {
          assert.equal(reply.type, "error");
          assert.match(reply.message, expected);
          assert(reply.message.length < 500);
        } else assert.equal(reply.value, expected);
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  app.close();
  server.close();
}
