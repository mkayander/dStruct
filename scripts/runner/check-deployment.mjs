/** Read-only public asset check. No bypass tokens or code execution. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = new URL(process.argv[2]);
assert(
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(process.argv[2]),
  "Supply one explicit https://<runner>.vercel.app origin",
);
const manifest = JSON.parse(
  await readFile(new URL("dist/health.json", import.meta.url), "utf8"),
);
const config = JSON.parse(
  await readFile(new URL("vercel.json", import.meta.url), "utf8"),
);
async function request(path) {
  const response = await fetch(new URL(path, origin), {
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, path);
  assert(!response.headers.has("set-cookie"), "Credential-bearing response");
  const routes = ["/(.*)", path];
  if (path.startsWith("/0.29.4/")) routes.push("/0.29.4/(.*)");
  for (const rule of config.headers.filter((item) =>
    routes.includes(item.source),
  )) {
    for (const { key, value } of rule.headers) {
      if (key === "Cache-Control") {
        const directives = (str) =>
          str
            .split(",")
            .map((token) => token.trim())
            .sort();
        assert.deepEqual(
          directives(response.headers.get(key) ?? ""),
          directives(value),
          key + " on " + path,
        );
        continue;
      }
      assert.equal(response.headers.get(key), value, key + " on " + path);
    }
  }
  return response;
}
assert.deepEqual(await (await request("/health.json")).json(), manifest);
for (const [file, { type, bytes, sha256 }] of Object.entries(manifest.assets)) {
  const url = file === "/index.html" ? "/" : file;
  const response = await request(url);
  const mime = response.headers.get("content-type").split(";")[0];
  assert(
    mime === type ||
      (type === "text/javascript" && mime === "application/javascript"),
    url + " mime",
  );
  const body = await response.arrayBuffer();
  assert.equal(body.byteLength, bytes);
  assert.equal(
    createHash("sha256").update(Buffer.from(body)).digest("hex"),
    sha256,
  );
}
console.info(
  "Public assets and policy headers match. Browser isolation gates remain separate.",
);
