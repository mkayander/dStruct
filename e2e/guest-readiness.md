# Guest execution development audit

Start the [local app and static runner](../scripts/runner/README.md#local-execution-lab), then run from the repository root with the locked dependencies and Playwright Chromium installed.

```sh
pnpm exec playwright test -c e2e/guest-readiness.config.ts
```

Append `-g JavaScript` or `-g Python` for one language. The separate configuration has no preview URL, credentials, retries or automatic server startup. It runs one browser worker at a time. The audit blocks non-loopback HTTP requests. Each case gets a fresh browser context, the plain editor and two deliberate Run clicks with recording disabled and then enabled.

## What counts

A separate development agent drafted the paired cases and expected observations before inspecting runtime results. Both versions use the same frozen inputs and scalar outcomes. The 50 algorithms yield 100 language cases and 200 execution attempts in a full run. Preserve all failures in the denominator. The two versions of an algorithm are related, and these public regression fixtures cannot satisfy the independent held-out evaluation in [#260](https://github.com/mkayander/dStruct/issues/260).

- The fixture header supplies the function name and parameters. The harness wraps each body in an ordinary function and removes its single `@` before pasting. This marker specifies the line expected to produce a particular binding and value. The editor must infer the entry and keep source and arguments unchanged.
- For each successful execution, the visible result and post-run argument previews must match both the frozen expectations and the other recording mode. Deliberately wrong functions keep the wrong answer. Each expected exception checks the type and message substring in both modes. The UI provides no post-error argument preview.
- The slider scans forward to the first matching visible change, expanding the variable list when needed. It checks the original line number, source text, binding name and changed scalar value. A seek away and back must restore the matching change. Per-case console rows include the cursor index and whether the inspector signaled a partial recording during this scan. The Playwright pass/fail report remains authoritative, including cases that failed before emitting a row.

This diagnostic checks one selected write per program. It does not certify every intermediate event, visual projection, error traceback, device or isolation boundary. Keep broader guest execution gated pending the release checks.
