# Guest execution verification

This change builds on v1.407.0. It connects the guest editor to the existing isolated QuickJS and Pyodide workers and the Studio renderer. See the [local launch and release procedure](../scripts/runner/README.md) for copyable examples and [visual checks](observed-visuals.md) for timing and memory methodology.

## What changed

| Work | Local evidence | Remaining limits |
| --- | --- | --- |
| #234, #258, #305 | Parse without execution. Paste a function or pick an entry. Preserve positional and named arguments, local cases, manual input and per-language drafts. Edit the comparison in reducePairs and observe the wrong answer. | Manual selectors for ambiguous scripts. JSON arguments and basic scalar self-checks. No schema-specific argument builder. |
| #253–256, #306 | Protocol 3 attributes completed observations to source and invocation. Replay shares unchanged values between cursors. Both sides validate source bounds, identity of the request, event order and byte budgets. | Same-line writes can coalesce. A callback can outlive a binding. Arbitrary proxies, asynchronous scheduling and suspended generators cannot be reliably inspected. The 256-event budget ends recording. |
| #307, #308, #259 | Select and pin a binding, jump between writes, inspect a waiting caller, cross recorded returns, seek backward and edit. Compare Monaco with the plain editor. | A missing frame, skipped value or truncated observation cannot establish an assignment. The call view follows the captured stack. |
| #257, #309, #261 | Reuse the Studio surface, camera and sound preference. Cover numeric arrays, ordered slots, stacks, queues, grids, linked records, trees, dictionaries and small graphs. Verify canvas fallback and cursor preservation. | Explicit graph mappings for ambiguous values. No inferred algorithm or fabricated traversal. A general graph editor and additional graph lessons are separate work. |
| #252, #279 | Fresh VM per run, version and language handshake, bounded observation stream, discard on navigation, Stop, recovery, stale-worker rejection and independent switches. | Neither guest language is cleared for public use. Production smoke checks below concern the previously hosted runtime only. |

## Historical differential diagnostic

Each attempt runs one frozen case twice with the same interpreter, once with recording off and once on. The helpers pass reuses the same 50 JavaScript cases. A return means the interpreter completed, even when the solution is wrong. Preview equality compares the returned value and post-run arguments. Complete means both previews fit. A changed binding is an observed assignment or mutation. Only returned results report whether recording reached its limit. Failed attempts have unknown cap status.

| Mode | Attempts | Returned off / on | Matching previews | Complete matches | Returned with changed binding | Returned with trace cap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Plain JavaScript | 50 | 16 / 16 | 16 | 15 | 16 | 1 |
| With JavaScript helpers | 50 | 47 / 47 | 47 | 45 | 44 | 7 |
| Python | 50 | 42 / 42 | 42 | 41 | 24 | 1 |

All 150 pairs agreed on whether execution returned. Failures are retained in the denominator. The JavaScript helper switch recovers 31 older examples. The frozen selection also contains an external grid API, a numeric-looking string converted to a number and a missing tree argument. Eight Python cases failed in both modes. Matching failures do not establish equivalent errors. The matrix cannot certify unseen-code accuracy or useful visualization rate.

## Reproduction and browser checks

Run `pnpm run test:ci`, `pnpm run lint` and a production build. With both loopback ports free, `pnpm run test:critical` owns its own servers. For all three browser engines use the local servers and the separate command in the [runner guide](../scripts/runner/README.md). Run stress checks separately with `pnpm exec playwright test -c playwright.sandbox.config.ts e2e/sandbox-retry.spec.ts`.

- Windows, Node 24.11.1. The local suite passed 745 Vitest tests and 28 Python harness tests, static runner verification, TypeScript and the production build. ESLint reported 48 warnings and zero errors. All 69 Chromium critical tests passed in two runs (64 and 5). The separate PostgreSQL cache fixture was outside this run.
- On Chromium, Firefox and WebKit, 10 small paired algorithms per language passed with tracing both off and on. Each browser completed 40 runs with explicit result and post-run argument checks, including the deliberately incorrect variant. Each engine also passed 10 immediate Stop and retry cycles per language. Separate fixtures verified the six stack changes, renamed input and bug, waiting callers, source decorations, step reversal, fallback rendering and replay after edits.
- The 100-deep test at 320×640 and 640×320 kept three visible call rows. Python reached the 256-event recording boundary while unwinding and still returned 99. Selecting a caller, navigating and rerunning remained possible. All phone checks here used browser emulation.
- The guest editor and privacy tests passed on all three engines after switching Monaco to local app assets. Tests rejected analytics, checked synthetic markers in request URLs, headers and bodies, blocked external traffic including the app shell's icon stylesheet, and verified credential-free runner requests. This is a functional regression check.
- Chromium and Firefox submitted one non-silent Web Audio buffer each for a tested write and its reversal, with none during pinning or muted stepping. The Windows WebKit build lacked Web Audio. It disabled the unavailable sound control and continued stepping. No physical speaker or headphones were assessed.

## Release decision

- **JavaScript and Python remain disabled.** The previous hosted v2 assets passed manifest and policy comparison and six trusted smoke tests across Chromium, Firefox and WebKit. The production availability endpoint returned 404 with no languages, tracing or graphics. Repeat those checks on the actual v3 deployment before any activation.
- **Isolation needs independent review.** In particular, Pyodide still needs dynamic evaluation and lacks an independently verified FFI boundary and a hard per-job heap cap. Frame removal and browser worker close notifications are separate measurements. Neither establishes the instant at which guest CPU use ends.
- **#260 and #310 need external evidence.** Developer fixtures, historical examples, browser emulation and a fast prepared interpreter do not satisfy independent holdout, five-newcomer observation, physical Android and iOS, production network, memory and cancellation requirements. Record actual results separately for each language. Keep instrumentation, graphics and guest admission off until their own gates pass.
