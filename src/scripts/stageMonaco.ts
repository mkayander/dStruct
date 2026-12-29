import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Use the lockfile installation for both the reviewed and guest editors.
// Keep the AMD distribution intact so its lazy chunks and workers resolve
// against the app origin. No guest program is evaluated by this editor.
export function stageMonaco() {
  const root = process.cwd();
  const source = join(root, "node_modules", "monaco-editor");
  const target = join(root, "public", "generated", "monaco");
  mkdirSync(target, { recursive: true });
  cpSync(join(source, "min", "vs"), join(target, "vs"), { recursive: true });
  for (const file of ["LICENSE", "ThirdPartyNotices.txt"])
    copyFileSync(join(source, file), join(target, file));
}
