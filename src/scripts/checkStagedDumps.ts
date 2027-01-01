import { execFileSync } from "node:child_process";

import { assertPublicDump } from "./publicDump";

const paths = execFileSync(
  "git",
  ["ls-files", "--cached", "-z", "--", "public-dumps/"],
  { encoding: "utf8" },
);
for (const path of paths.split("\0").filter(Boolean)) {
  if (!path.endsWith(".json")) throw new Error("Expected public dump JSON");
  const contents = execFileSync("git", ["show", ":" + path], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  assertPublicDump(JSON.parse(contents));
}
