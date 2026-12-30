import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const required = [
  "CDN Requests",
  "Fast Data Transfer",
  "Fast Origin Transfer",
  "Function Invocations",
  "Active CPU",
  "Provisioned Memory",
];

export function budget(report) {
  if (report.plan !== "hobby" || report.context !== "max-kayanders-projects")
    throw new Error("Unexpected Vercel team or plan");
  return required.map((name) => {
    const meter = report.allowances.find((entry) => entry.name === name);
    if (
      !meter ||
      !Number.isFinite(meter.limit) ||
      meter.limit <= 0 ||
      !Number.isFinite(meter.used) ||
      meter.used < 0 ||
      meter.period !== "rolling_30_days"
    )
      throw new Error("Missing or invalid meter " + name);
    const used = meter.used / meter.limit;
    return {
      name,
      unit: meter.unit,
      used: meter.used,
      limit: meter.limit,
      percent: Number((100 * used).toFixed(2)),
      project:
        meter.groups?.find((group) => group.name === "dstruct")?.used ?? null,
      alert: used >= 0.7,
    };
  });
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const report = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
  const meters = budget(report);
  console.log(JSON.stringify({ period: report.period, meters }, null, 2));
  if (meters.some((meter) => meter.alert)) process.exitCode = 2;
}
