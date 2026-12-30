import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

type LogRecord = Record<string, unknown>;

function classify(record: LogRecord) {
  const agent = record.userAgent ?? record.user_agent;
  if (typeof agent !== "string" || !agent.trim()) return "unknown";
  if (/\bdStruct-(Playwright|PreviewSmoke|PreviewWait)\//i.test(agent))
    return "dStruct automation";
  if (/bot\b|spider|crawler|slurp|facebookexternalhit/i.test(agent))
    return "declared crawler";
  if (
    /HeadlessChrome|Playwright|curl\/|python-requests|Lighthouse/i.test(agent)
  )
    return "other automation";
  return "unclassified";
}

function deployment(record: LogRecord) {
  if (record.environment === "preview" || record.environment === "production")
    return record.environment;
  if (record.domain === "dstruct.pro" || record.domain === "www.dstruct.pro")
    return "production";
  // Deployment URLs on vercel.app can also serve production builds.
  return "unknown";
}

/** Counts sampled log records. Runtime logs can contain multiple messages per
 * request and omit static hits entirely. Never infer unique visitors from these.
 */
export async function summarizeTraffic(
  lines: AsyncIterable<string> | string[],
) {
  const counts: Record<string, number> = {};
  let invalid = 0;
  for await (const line of lines) {
    if (!line.trim()) continue;
    let record: unknown;
    try {
      record = JSON.parse(line);
    } catch {
      invalid++;
      continue;
    }
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      invalid++;
      continue;
    }
    const entry = record as LogRecord;
    const group = deployment(entry) + " / " + classify(entry);
    counts[group] = (counts[group] ?? 0) + 1;
  }
  return { counts, invalid };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const result = await summarizeTraffic(lines);
  console.log(JSON.stringify(result, null, 2));
  if (result.invalid || !Object.keys(result.counts).length)
    process.exitCode = 1;
}
