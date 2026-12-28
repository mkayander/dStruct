import { writeFileSync } from "node:fs";

import { stylesheet } from "../src/shared/design-system/tokens/stylesheet";

writeFileSync("src/shared/design-system/tokens/tokens.css", stylesheet());
