import { ESLint, Linter } from "eslint";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { sep } from "node:path";

// Compare paths, so deleting one legacy dependency cannot hide a new consumer.
const inventory = readFileSync("docs/mui-emotion-inventory.md", "utf8");
const allowed = [...inventory.matchAll(/^- `(src\/[^`]+)`\r?$/gm)].map(
  ([, file]) => file,
);
const consumers = globSync("src/**/*.{ts,tsx,js,jsx,mjs,cjs,css,scss}", {
  exclude: ["**/generated/**", "**/*.worker.js"],
})
  .filter((file) =>
    /@mui\/|@emotion\/|notistack/.test(readFileSync(file, "utf8")),
  )
  .map((file) => file.split(sep).join("/"));
assert.deepEqual(
  consumers.sort(),
  allowed.sort(),
  "Use native controls and CSS Modules for new UI. Remove migrated paths from docs/mui-emotion-inventory.md.",
);

const engine = new ESLint();
const linter = new Linter();
const primitive = "src/shared/ui/studio/Controls.tsx";
const home = "src/features/homePage/ui/studio/Home.tsx";
const legacy = "src/features/appBar/ui/MainAppBar.tsx";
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
  [home, "@mui/material/Button", true],
  [home, "@emotion/react", true],
  [home, "#/shared/hooks", true],
  [home, "@base-ui/react/dialog", true],
  [primitive, "#/features/studio/Studio", true],
  [primitive, "three", true],
  [primitive, "#/store/hooks", true],
  [home, "#/shared/ui/studio/Controls", false],
  [legacy, "@mui/material/Button", false],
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
