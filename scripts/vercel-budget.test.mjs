import assert from "node:assert/strict";
import { test } from "vitest";

import { budget } from "./vercel-budget.mjs";

test("warn on shared Hobby usage at 70% even when project use is low", () => {
  const report = {
    plan: "hobby",
    context: "max-kayanders-projects",
    allowances: [
      "CDN Requests",
      "Fast Data Transfer",
      "Fast Origin Transfer",
      "Function Invocations",
      "Active CPU",
      "Provisioned Memory",
    ].map((name) => ({
      name,
      period: "rolling_30_days",
      limit: 100,
      used: 69.99,
      groups: [{ name: "dstruct", used: 1 }],
    })),
  };
  assert.ok(budget(report).every((meter) => !meter.alert));
  report.allowances[0].used = 70;
  assert.equal(budget(report)[0].alert, true);
  assert.equal(budget(report)[0].project, 1);
  report.allowances.pop();
  assert.throws(() => budget(report), /Missing/);
  assert.throws(() => budget({ ...report, context: "another" }), /Unexpected/);
});
