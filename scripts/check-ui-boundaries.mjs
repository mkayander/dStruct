import { ESLint, Linter } from "eslint";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { sep } from "node:path";

const consumers = globSync("src/**/*.{ts,tsx,js,jsx,mjs,cjs,css,scss}", {
  exclude: ["**/generated/**", "**/*.worker.js"],
})
  .filter((file) =>
    /@mui\/|@emotion\/|notistack/.test(readFileSync(file, "utf8")),
  )
  .map((file) => file.split(sep).join("/"));
assert.deepEqual(
  consumers.sort(),
  [],
  "Use native controls and CSS Modules for new UI.",
);

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
for (const name of Object.keys({
  ...manifest.dependencies,
  ...manifest.devDependencies,
})) {
  assert.doesNotMatch(name, /^(?:@mui\/|@emotion\/|notistack$)/);
}
const engine = new ESLint();
const linter = new Linter();
const primitive = "src/shared/ui/studio/Controls.tsx";
const home = "src/features/homePage/ui/studio/Home.tsx";
const replay = "src/features/sandbox/ReplayPanel.tsx";
const appBar = "src/features/appBar/ui/MainAppBar.tsx";
for (const [filePath, dependency, blocked] of [
  [
    "src/features/playground/ui/MobilePhaseNavBar.tsx",
    "@mui/material/Tabs",
    true,
  ],
  [
    "src/features/playground/ui/MobilePhaseNavBar.tsx",
    "#/shared/hooks/useI18nContext",
    false,
  ],
  ["src/features/playground/ui/MobilePlayground.tsx", "@mui/material", true],
  ["src/shared/ui/templates/PanelWrapper.tsx", "@emotion/styled", true],
  [replay, "@mui/material", true],
  [replay, "#/shared/hooks", true],
  [replay, "#/shared/ui/studio/Controls", false],
  [home, "@mui/material/Button", true],
  [home, "@emotion/react", true],
  [home, "#/shared/hooks", true],
  [home, "@base-ui/react/dialog", true],
  [primitive, "#/features/studio/Studio", true],
  [primitive, "three", true],
  [primitive, "#/store/hooks", true],
  [home, "#/shared/ui/studio/Controls", false],
  [appBar, "@mui/material/Button", true],
  [appBar, "notistack", true],
  [appBar, "next/link", false],
]) {
  // Resolve the real path-specific rule, then test only that rule on a
  // standalone JS import. This fixture has no dependency on generated TS types.
  const config = await engine.calculateConfigForFile(filePath);
  const rule = config?.rules?.["no-restricted-imports"];
  assert.ok(rule, "No effective import boundary at " + filePath);
  const messages = linter.verify('import "' + dependency + '";\n', {
    rules: { "no-restricted-imports": rule },
  });
  assert.equal(
    messages.some((item) => item.fatal),
    false,
    JSON.stringify(messages),
  );
  assert.equal(
    messages.some((item) => item.ruleId === "no-restricted-imports"),
    blocked,
    filePath + " → " + dependency + " " + JSON.stringify({ rule, messages }),
  );
}
