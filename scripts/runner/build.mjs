/** A separate Vercel project. Never publish Next.js files or environment values. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { PROTOCOL_VERSION } from "../../src/features/sandbox/protocol.ts";
import { runnerAssets } from "./assets.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const parent = "https://dstruct.pro";
const { files, framePolicy, workerPolicy, pythonPolicy } =
  await runnerAssets(parent);
const config = JSON.parse(await readFile(join(root, "vercel.json"), "utf8"));
const dist = join(root, "dist");
const notices = [
  "Pyodide 0.29.4, Mozilla Public License 2.0. Source and license at https://github.com/pyodide/pyodide/tree/0.29.4",
  "CPython 3.13.2, Python Software Foundation License and included third party notices at https://docs.python.org/3.13/license.html",
  "Emscripten 4.0.9, MIT and NCSA licenses at https://github.com/emscripten-core/emscripten/blob/4.0.9/LICENSE",
];
for (const name of [
  "@babel/parser",
  "@datastructures-js/priority-queue",
  "@datastructures-js/queue",
  "zod",
  "quickjs-emscripten-core",
  "@jitl/quickjs-singlefile-cjs-release-sync",
]) {
  notices.push(
    name,
    await readFile(join(root, "../../node_modules", name, "LICENSE"), "utf8"),
  );
}
const resolveQueue = createRequire(import.meta.url).resolve(
  "@datastructures-js/priority-queue",
);
const heap = createRequire(resolveQueue).resolve("@datastructures-js/heap");
notices.push(
  "@datastructures-js/heap",
  await readFile(join(dirname(heap), "LICENSE"), "utf8"),
);
files.set("/notices.txt", ["text/plain", notices.join("\n\n")]);
const manifest = { version: PROTOCOL_VERSION, parent, assets: {} };
for (const [url, [type, body, policy]] of files) {
  const path = url === "/" ? "/index.html" : url;
  if (type === "text/javascript" || type === "text/html") {
    for (const name of new Set([url, path])) {
      const rule = config.headers.find((item) => item.source === name);
      const csp = rule?.headers.find(
        (item) => item.key === "Content-Security-Policy",
      )?.value;
      assert.equal(csp, policy ?? framePolicy);
      if (policy)
        assert.equal(csp, path === "/python.js" ? pythonPolicy : workerPolicy);
    }
    assert(!body.includes("http://localhost:3113"));
  }
  const file = join(dist, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body);
  manifest.assets[path] = {
    type,
    bytes: Buffer.byteLength(body),
    sha256: createHash("sha256").update(body).digest("hex"),
  };
}
await writeFile(join(dist, "health.json"), JSON.stringify(manifest, null, 2));
const output = (
  await readdir(dist, { recursive: true, withFileTypes: true })
).map((file) => {
  assert(file.isFile() || file.isDirectory());
  return join(file.parentPath, file.name);
});
const allowed = new Set(
  [...Object.keys(manifest.assets), "/health.json", "/0.29.4"].map((name) =>
    join(dist, name),
  ),
);
assert.deepEqual(
  new Set(output),
  allowed,
  "Unexpected files in execution site. Build in a clean checkout.",
);
console.info("Verified static execution files", Object.keys(manifest.assets));
