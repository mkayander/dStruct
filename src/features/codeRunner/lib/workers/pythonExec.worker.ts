import { loadPyodide, type PyodideInterface, version } from "pyodide";

import arrayTrackerSrc from "#/packages/dstruct-runner/python/array_tracker.py";
import arrayTrackerTransformerSrc from "#/packages/dstruct-runner/python/array_tracker_transformer.py";
import collectionTrackerSrc from "#/packages/dstruct-runner/python/collection_tracker.py";
import execPySrc from "#/packages/dstruct-runner/python/exec.py";
import executionLocationSrc from "#/packages/dstruct-runner/python/execution_location.py";
import lineTrackingTransformerSrc from "#/packages/dstruct-runner/python/line_tracking_transformer.py";
import outputSrc from "#/packages/dstruct-runner/python/output.py";
import sharedTypesSrc from "#/packages/dstruct-runner/python/shared_types.py";
import solutionDisplaySrc from "#/packages/dstruct-runner/python/solution_display.py";
import treeUtilsSrc from "#/packages/dstruct-runner/python/tree_utils.py";

import type { SerializedPythonArg } from "../createPythonRuntimeArgs";
import type {
  PythonWorkerInMessage,
  PythonWorkerOutMessage,
} from "./pythonExec.worker.types";

let pyodide: PyodideInterface | null = null;
let blackFormatterReady = false;

const HARNESS_DIR = "/home/pyodide";

// Bundlers bundle this worker into /_next/static/chunks/, so loadPyodide's
// auto-detected indexURL would point there instead of at the actual Pyodide
// assets. We derive the correct CDN URL from the installed package version.
const DEFAULT_CDN_URL = `https://cdn.jsdelivr.net/pyodide/v${version}/full/`;

const HARNESS_FILES: Record<string, string> = {
  "shared_types.py": sharedTypesSrc,
  "output.py": outputSrc,
  "solution_display.py": solutionDisplaySrc,
  "array_tracker.py": arrayTrackerSrc,
  "collection_tracker.py": collectionTrackerSrc,
  "array_tracker_transformer.py": arrayTrackerTransformerSrc,
  "execution_location.py": executionLocationSrc,
  "line_tracking_transformer.py": lineTrackingTransformerSrc,
  "tree_utils.py": treeUtilsSrc,
  "exec.py": execPySrc,
};

function serializeError(err: unknown): {
  name: string;
  message: string;
  stack?: string;
} {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  return { name: "Error", message: String(err) };
}

function postError(requestId: string, err: unknown): void {
  const msg: PythonWorkerOutMessage = {
    type: "ERROR",
    requestId,
    error: serializeError(err),
  };
  self.postMessage(msg);
}

function postProgress(value: number, stage: string): void {
  const msg: PythonWorkerOutMessage = { type: "PROGRESS", value, stage };
  self.postMessage(msg);
}

async function handleInit(indexURL?: string) {
  if (pyodide) {
    postProgress(100, "Ready");
    const msg: PythonWorkerOutMessage = { type: "READY" };
    self.postMessage(msg);
    return;
  }

  postProgress(5, "Loading runtime…");
  pyodide = await loadPyodide({ indexURL: indexURL ?? DEFAULT_CDN_URL });

  postProgress(45, "Preparing harness…");
  for (const [filename, source] of Object.entries(HARNESS_FILES)) {
    pyodide.FS.writeFile(`${HARNESS_DIR}/${filename}`, source);
  }

  postProgress(70, "Importing Python…");
  // Invalidate import caches so Python sees the files we just wrote.
  // See: https://pyodide.org/en/stable/usage/faq.html#why-can-t-i-import-a-file-i-just-wrote-to-the-file-system
  // Configure sys.path via the globals API instead of string interpolation.
  pyodide.globals.set("__harness_dir__", HARNESS_DIR);
  await pyodide.runPythonAsync(`
import importlib, sys, json
importlib.invalidate_caches()
_hdir = __harness_dir__
if _hdir not in sys.path:
    sys.path.insert(0, _hdir)
del _hdir
from exec import safe_exec
`);
  pyodide.globals.delete("__harness_dir__");

  postProgress(100, "Ready");
  const msg: PythonWorkerOutMessage = { type: "READY" };
  self.postMessage(msg);
}

async function ensureBlackFormatter(): Promise<void> {
  if (!pyodide || blackFormatterReady) return;

  await pyodide.loadPackage("micropip");
  await pyodide.runPythonAsync(`
import micropip
await micropip.install("black")
`);
  blackFormatterReady = true;
}

async function handleFormat(requestId: string, code: string) {
  if (!pyodide) {
    postError(
      requestId,
      new Error("Pyodide not initialized. Send INIT first."),
    );
    return;
  }

  try {
    await ensureBlackFormatter();
    pyodide.globals.set("__format_src__", code);
    const payloadJson: string = await pyodide.runPythonAsync(`
import json as _json
from black import Mode, format_str

_src = __format_src__
try:
    _out = format_str(_src, mode=Mode())
    _payload = {"ok": True, "text": _out}
except Exception as _e:
    _payload = {"ok": False, "text": _src, "message": str(_e)}
_json.dumps(_payload)
`);

    const payload = JSON.parse(payloadJson) as {
      ok: boolean;
      text: string;
      message?: string;
    };

    if (!payload.ok) {
      postError(
        requestId,
        new Error(payload.message ?? "Black could not format this code."),
      );
      return;
    }

    const msg: PythonWorkerOutMessage = {
      type: "FORMAT_RESULT",
      requestId,
      formatted: payload.text,
    };
    self.postMessage(msg);
  } catch (err: unknown) {
    postError(requestId, err);
  } finally {
    pyodide?.globals.delete("__format_src__");
  }
}

async function handleRun(
  requestId: string,
  code: string,
  args?: SerializedPythonArg[],
) {
  if (!pyodide) {
    postError(
      requestId,
      new Error("Pyodide not initialized. Send INIT first."),
    );
    return;
  }

  try {
    pyodide.globals.set("__user_code__", code);
    // Pass args as JSON text so Pyodide materializes plain dict/list in Python.
    // Passing live JS objects via globals.set yields JsProxy (no dict.get, etc.).
    pyodide.globals.set("__user_args_json__", JSON.stringify(args ?? null));

    const resultJson: string = await pyodide.runPythonAsync(`
import json as _json
_user_args = _json.loads(__user_args_json__)
_result = safe_exec(__user_code__, _user_args, separate_console=True)
_json.dumps(_result)
`);

    const result = JSON.parse(resultJson);
    const msg: PythonWorkerOutMessage = {
      type: "RUN_RESULT",
      requestId,
      result,
    };
    self.postMessage(msg);
  } catch (err: unknown) {
    postError(requestId, err);
  } finally {
    pyodide?.globals.delete("__user_code__");
    pyodide?.globals.delete("__user_args_json__");
  }
}

self.addEventListener(
  "message",
  (event: MessageEvent<PythonWorkerInMessage>) => {
    const { data } = event;

    switch (data.type) {
      case "INIT":
        handleInit(data.indexURL).catch((err: unknown) => {
          console.error("Pyodide INIT failed:", err);
          postError("__init__", err);
        });
        break;

      case "RUN":
        handleRun(data.requestId, data.code, data.args).catch(
          (err: unknown) => {
            console.error("Pyodide RUN failed:", err);
            postError(data.requestId, err);
          },
        );
        break;

      case "FORMAT":
        handleFormat(data.requestId, data.code).catch((err: unknown) => {
          console.error("Pyodide FORMAT failed:", err);
          postError(data.requestId, err);
        });
        break;

      default:
        console.error("Unknown message type:", data);
    }
  },
);
