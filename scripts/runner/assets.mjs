import { build } from "esbuild";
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
  const workerPolicy =
    "default-src 'none'; script-src 'unsafe-eval' 'wasm-unsafe-eval'; worker-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'";
  const files = new Map();
  async function bundle(name) {
    const result = await build({
      entryPoints: [runner + name + ".ts"],
      bundle: true,
      minify: true,
      format: "iife",
      write: false,
      platform: "browser",
      loader: { ".py": "text" },
      define: {
        __RUNNER_PARENT__: JSON.stringify(host),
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
  files.set("/", [
    "text/html",
    '<!doctype html><meta charset="utf-8"><title>dStruct execution host</title><script src="/frame.js" defer></script>',
  ]);
  files.set("/frame.js", ["text/javascript", await bundle("frame")]);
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
    workerPolicy,
  ]);
  for (const [file, mime] of [
    ["pyodide.asm.wasm", "application/wasm"],
    ["python_stdlib.zip", "application/zip"],
    ["pyodide-lock.json", "application/json"],
  ]) {
    files.set("/0.29.4/" + file, [mime, await readFile(pyodide + file)]);
  }
  return { files, framePolicy, workerPolicy };
}
