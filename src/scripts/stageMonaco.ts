import { copyFileSync, cpSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { monacoVersion } from "../shared/lib/monacoAssets";

// Use the lockfile installation for both the reviewed and guest editors.
// Keep the AMD distribution intact so its lazy chunks and workers resolve
// against the app origin. No guest program is evaluated by this editor.
export function stageMonaco() {
  const root = process.cwd();
  const source = join(root, "node_modules", "monaco-editor");
  const installed = JSON.parse(
    readFileSync(join(source, "package.json"), "utf8"),
  );
  if (installed.version !== monacoVersion)
    throw new Error(
      "Update monacoVersion in monacoAssets.ts to " + installed.version,
    );
  const target = join(root, "public", "generated", "monaco", monacoVersion);
  mkdirSync(target, { recursive: true });
  cpSync(join(source, "min", "vs"), join(target, "vs"), { recursive: true });
  for (const file of ["LICENSE", "ThirdPartyNotices.txt"])
    copyFileSync(join(source, file), join(target, file));
}
