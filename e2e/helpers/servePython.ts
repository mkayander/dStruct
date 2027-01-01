import type { Page } from "@playwright/test";
import path from "node:path";

export async function servePython(page: Page) {
  // Keep the worker, interpreter and harness real while removing CDN variability.
  await page
    .context()
    .route("https://cdn.jsdelivr.net/pyodide/v*/full/*", async (route) => {
      const file = path.basename(new URL(route.request().url()).pathname);
      if (
        ![
          "pyodide.asm.wasm",
          "pyodide.asm.js",
          "python_stdlib.zip",
          "pyodide-lock.json",
        ].includes(file)
      )
        return route.abort();
      await route.fulfill({
        path: path.resolve("node_modules/pyodide", file),
        headers: { "access-control-allow-origin": "*" },
      });
    });
}
