import assert from "node:assert/strict";
import test from "node:test";

import { activePreview, affects, budget, day } from "./deployment-policy.mjs";

test("count canceled builds, deduplicate IDs and reserve 30 slots", () => {
  const rows = Array.from({ length: 100 }, (_, index) => ({
    uid: "job-" + index,
    created: day,
    state: "CANCELED",
  }));
  assert.equal(budget(rows.slice(0, 69), day).alert, false);
  assert.deepEqual(budget([...rows.slice(0, 70), rows[0]], day), {
    used: 70,
    alert: true,
    remaining: 30,
  });
  assert.equal(budget(rows, day).remaining, 0);
  assert.equal(budget(rows, day * 2).used, 0);
  assert.throws(() => budget([{}]));
});

test("only recently active same-repository PRs qualify", () => {
  const pull = {
    state: "open",
    draft: false,
    head: { repo: { id: 502182075 }, ref: "feature" },
    base: { ref: "main" },
    updated_at: new Date().toISOString(),
  };
  assert.ok(activePreview(pull));
  for (const change of [
    { draft: true },
    { state: "closed" },
    { head: { repo: { id: 1 } } },
    { updated_at: "2020-01-01" },
  ])
    assert.ok(!activePreview({ ...pull, ...change }));
});

test("docs and release metadata skip without hiding application changes", () => {
  for (const project of ["dstruct", "dstruct-runner"]) {
    assert.ok(!affects(project, ["docs/setup.md", "README.md"]));
    assert.ok(!affects(project, ["CHANGELOG.md", "package.json"], true));
    assert.ok(affects(project, ["pnpm-lock.yaml"]));
  }
  assert.ok(affects("dstruct", ["src/page.tsx", "package.json"], true));
  assert.ok(!affects("dstruct-runner", ["src/page.tsx"]));
  assert.ok(affects("dstruct-runner", ["scripts/runner/build.mjs"]));
});
