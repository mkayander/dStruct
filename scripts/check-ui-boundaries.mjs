import { ESLint } from "eslint";
import assert from "node:assert/strict";

const engine = new ESLint();
const primitive = "src/shared/ui/studio/Controls.tsx";
const home = "src/features/homePage/ui/studio/Home.tsx";
const legacy = "src/features/appBar/ui/MainAppBar.tsx";
for (const [filePath, dependency, blocked] of [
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
  const [result] = await engine.lintText('import "' + dependency + '";\n', {
    filePath,
  });
  assert.equal(result.fatalErrorCount, 0, result.messages[0]?.message);
  assert.equal(
    result.messages.some((item) => item.ruleId === "no-restricted-imports"),
    blocked,
    filePath + " → " + dependency,
  );
}
