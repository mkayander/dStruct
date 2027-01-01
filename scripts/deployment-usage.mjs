import { execFileSync } from "node:child_process";

import { budget, day } from "./deployment-policy.mjs";

const now = Date.now();
const since = now - day;
let until = now;
const records = [];
while (until > since) {
  const path = "/v6/deployments?limit=100&since=" + since + "&until=" + until;
  const args = ["api", path, "--scope", "max-kayanders-projects"];
  const raw =
    process.platform === "win32"
      ? execFileSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-Command",
            "vercel api '" + path + "' --scope max-kayanders-projects",
          ],
          { maxBuffer: 8e6 },
        )
      : execFileSync("vercel", args, { maxBuffer: 8e6 });
  const page = JSON.parse(raw);
  records.push(...page.deployments);
  if (!page.pagination.next) break;
  if (
    !Number.isSafeInteger(page.pagination.next) ||
    page.pagination.next >= until
  )
    throw new Error("Invalid cursor");
  until = page.pagination.next;
}
const meter = budget(records, now);
console.log(
  JSON.stringify({
    ...meter,
    app: budget(
      records.filter((row) => row.name === "dstruct"),
      now,
    ).used,
    runner: budget(
      records.filter((row) => row.name === "dstruct-runner"),
      now,
    ).used,
  }),
);
if (meter.alert) process.exitCode = 2;
