import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const runner = fileURLToPath(new URL(".", import.meta.url));
const pyodide = fileURLToPath(
  new URL("../../node_modules/pyodide/", import.meta.url),
);
export async function runnerAssets(host) {
  const framePolicy =
    "default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors " +
    host;
  const pythonPolicy =
    "default-src 'none'; script-src 'unsafe-eval' 'wasm-unsafe-eval'; worker-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'";
  const workerPolicy = pythonPolicy.replace("'unsafe-eval' ", "");
  const guest = await build({
    entryPoints: [runner + "guest.ts"],
    bundle: true,
    minify: true,
    format: "iife",
    globalName: "guest",
    write: false,
    platform: "neutral",
    mainFields: ["main"],
  });
  const files = new Map();
  const workerPaths = {};
  async function bundle(name) {
    const result = await build({
      entryPoints: [runner + name + ".ts"],
      bundle: true,
      minify: true,
      format: "iife",
      write: false,
      platform: "browser",
      // Emscripten includes a Node-only fs import. The browser build has no Node runtime.
      external: ["fs"],
      loader: { ".py": "text" },
      define: {
        __GUEST__: JSON.stringify(guest.outputFiles[0].text),
        __WORKERS__: JSON.stringify(workerPaths),
        __RUNNER_PARENT__: JSON.stringify(host),
        __LOCAL_INTERRUPTS__: JSON.stringify(host === "http://localhost:3113"),
        "globalThis.process": "undefined",
        "process.env.NODE_ENV": '"production"',
      },
    });
    return result.outputFiles[0].text;
  }
  const version = JSON.parse(
    await readFile(pyodide + "package.json", "utf8"),
  ).version;
  if (version !== "0.29.4")
    throw new Error(
      "Review and pin the new Pyodide distribution before running",
    );

  files.set("/javascript.js", [
    "text/javascript",
    await bundle("javascript"),
    workerPolicy,
  ]);
  files.set("/python.js", [
    "text/javascript",
    [
      await readFile(pyodide + "pyodide.asm.js", "utf8"),
      await readFile(pyodide + "pyodide.js", "utf8"),
      await bundle("python"),
    ].join("\n;\n"),
    pythonPolicy,
  ]);
  // Version the worker URL by bytes AND policy. Browsers can reuse the
  // interpreter bundle, while every invocation still gets a pristine worker.
  for (const language of ["javascript", "python"]) {
    const path = "/" + language + ".js";
    const [, body, policy] = files.get(path);
    const digest = createHash("sha256")
      .update(body)
      .update(policy)
      .digest("hex");
    workerPaths[language] =
      host === "https://dstruct.pro" ? path + "?rev=" + digest : path;
  }
  const frame = await bundle("frame");
  files.set("/frame.js", ["text/javascript", frame]);
  const revision =
    host === "https://dstruct.pro"
      ? "?rev=" + createHash("sha256").update(frame).digest("hex")
      : "";
  files.set("/", [
    "text/html",
    '<!doctype html><meta charset="utf-8"><title>dStruct execution host</title><script src="/frame.js' +
      revision +
      '" defer></script>',
  ]);
  for (const [file, mime] of [
    ["pyodide.asm.wasm", "application/wasm"],
    ["python_stdlib.zip", "application/zip"],
    ["pyodide-lock.json", "application/json"],
  ]) {
    files.set("/0.29.4/" + file, [mime, await readFile(pyodide + file)]);
  }
  return { files, framePolicy, workerPolicy, pythonPolicy };
}
