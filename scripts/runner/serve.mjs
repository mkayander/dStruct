/** Loopback-only test server. Production requires a separately approved origin. */
import { createServer } from "node:http";

import { runnerAssets } from "./assets.mjs";

const address = "127.0.0.1:4174";
const host = "http://localhost:3113";
const { files, framePolicy } = await runnerAssets(host);
export const server = createServer((request, response) => {
  const item = files.get(request.url);
  if (
    !item ||
    request.method !== "GET" ||
    request.headers.host !== address ||
    request.headers.cookie ||
    request.headers.authorization
  ) {
    response.writeHead(403);
    response.end();
    return;
  }
  const [type, body, policy] = item;
  response.writeHead(200, {
    "Content-Type": type,
    "Cross-Origin-Embedder-Policy": "require-corp",
    "Content-Security-Policy": policy ?? framePolicy,
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    // Only the pinned, versioned Pyodide distribution is immutable.
    "Cache-Control": request.url.startsWith("/0.29.4/")
      ? "private, max-age=31536000, immutable"
      : "no-store",
    // Only the empty frame document embeds across origins. CSP still pins
    // its sole parent and no response grants cross-origin read access.
    "Cross-Origin-Resource-Policy":
      request.url === "/" && request.headers["sec-fetch-dest"] === "iframe"
        ? "cross-origin"
        : "same-origin",
    "Permissions-Policy":
      "geolocation=(), microphone=(), camera=(), payment=(), usb=()",
  });
  response.end(body);
}).listen(4174, "127.0.0.1", () =>
  console.info("Local execution frame ready for", host),
);
