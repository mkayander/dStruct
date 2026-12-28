# Playback verification

## Safe defaults

| Build setting | Effect |
| --- | --- |
| No override | Interactive Home. Sound starts off. Optional journey events stay off. |
| `DSTRUCT_LEGACY_HOME=1` | Restore the previous Home on rebuild. |
| `NEXT_PUBLIC_DSTRUCT_RENDERER=canvas` | Use Canvas in both interactive viewers. |
| `NEXT_PUBLIC_DSTRUCT_RENDERER=poster` | Keep Home still and use the standard live viewer. Scene links and code remain available. |
| `NEXT_PUBLIC_DSTRUCT_SOUND=off` | Disable stage sound controls. |
| `NEXT_PUBLIC_DSTRUCT_JOURNEY=1` | Allow consented custom events after verifying provider plan, privacy disclosure and event limits. |

Keep `DSTRUCT_LOCAL_RUNNER` unset for all hosted app builds. The separate execution host has its own release checks under `scripts/runner`.

## Repeatable checks

Run a production build and start it on loopback. With Chromium installed, set `PLAYWRIGHT_BASE_URL` to that server and run:

```sh
pnpm exec playwright test e2e/marketing-content.spec.ts e2e/home-hero-preview-nav.spec.ts e2e/home-webgl-nav.spec.ts e2e/studio.spec.ts e2e/instant-marketing-nav.spec.ts e2e/project-browser.spec.ts e2e/practice.spec.ts e2e/live-structures.spec.ts e2e/guided-replay.spec.ts e2e/home-budget.spec.ts --workers=1
```

The practice tests use the locked Pyodide distribution to remove CDN variability while running the interpreter and harness. Run the separate sandbox suite with the two origins described in its README. Never forward preview authorization headers to the runner.

## Initial synthetic comparison

One cold local production navigation per viewport in a fresh Chromium page with software WebGL. The check sampled resources five seconds after DOMContentLoaded. Script transfer sums resource transfer sizes for URLs containing .js. Canvas counts are mounted canvas elements. These are exploratory observations, not field percentiles or a causal performance claim.

| Revision | Viewport | LCP (ms) | Script transfer (bytes) | Canvases |
| --- | --- | ---: | ---: | ---: |
| 44e38ab | 1440 × 920 | 3136 | 1163406 | 2 |
| 44e38ab | 390 × 844 | 764 | 1163406 | 2 |
| Playable Home #282 | 1440 × 920 | 1196 | 1181632 | 1 |
| Playable Home #282 | 390 × 844 | 880 | 1181632 | 1 |

The first sample added 18,226 bytes and the phone-sized sample had a slower LCP. Continue measuring application providers, delayed renderer transfer and real phone performance. Record the deployment SHA, device, network, graphics mode and consent state. Compare at least five cold and warm runs per configuration. Report device frame intervals, input latency, layout shift, context loss and memory over three minutes separately from field data. The automated test attaches measurements to the Playwright report and checks structural budgets. Never report synthetic input delay as field INP.

## Reading consented event counts

When enabled, the document can emit each stage once. The clock begins with an eligible consented entry. Withdrawal clears memory. No visit identifier is stored. WebDriver sessions, unsupported pages, denied consent and automatic playback are excluded. The fields describe a broad entry route, viewport, edition source, language, outcome and elapsed whole seconds capped at 121. Never add a user identifier, full URL, problem name, query, source, input, result or error string.

For one fixed deployment window, group aggregate event counts by entry route. Divide the count of `playback_activated` by `playback_entry`. A successful result panel and deliberate live step or seek must occur in the same run within 120 seconds. Entries that never reach the editor remain in the denominator. `playback_demo` measures intentional interaction with a recording separately. Compare `playback_edit` with `playback_rerun` for the edit loop. For Daily use `playback_open_exact` over `playback_daily_exact` and `playback_open_related` over `playback_daily_related`, retaining `playback_daily_none` for coverage.

The measure is per consented document. A reload starts over and an app navigation that replaces the document can break attribution. An eligible visit after a previous visit is indistinguishable from a first visit. This cannot measure unique first-time users or seven-day returns. No real visitor baseline has been inferred from local tests.
