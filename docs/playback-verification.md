# Playback verification

## Safe defaults

| Build setting | Effect |
| --- | --- |
| No override | Interactive Home. Sound starts off. Optional journey events stay off. |
| `DSTRUCT_LEGACY_SHELL=1` | Rebuild with the legacy application providers around the Studio Home. |
| `DSTRUCT_LEGACY_HOME=1` | Restore the previous Home on rebuild. |
| `NEXT_PUBLIC_DSTRUCT_RENDERER=canvas` | Use Canvas in both interactive viewers. |
| `NEXT_PUBLIC_DSTRUCT_RENDERER=poster` | Keep Home still and use the standard live viewer. Scene links and code remain available. |
| `NEXT_PUBLIC_DSTRUCT_SOUND=off` | Disable stage sound controls. |
| `NEXT_PUBLIC_DSTRUCT_JOURNEY=1` | Allow consented custom events after verifying provider plan, privacy disclosure and event limits. |

Keep `DSTRUCT_LOCAL_RUNNER` unset for all hosted app builds. The separate execution host has its own release checks under `scripts/runner`.

## Critical path on every pull request

Run `pnpm test:ci` for the unit, component, worker and harness suites plus the runner build. With a default production build, run the browser checks from the repository root.

```sh
pnpm exec playwright install --with-deps chromium
pnpm build
pnpm test:critical
```

The dedicated Playwright config starts and stops both servers. Keep ports 3113 and 4174 free. The local lab requires the exact parent `http://localhost:3113` and runner `http://127.0.0.1:4174`. Home uses the numeric loopback address so its local transfer budget applies. The suite uses a clean browser context per test, one worker and zero retries. Use the bundled Chromium by default. Local environments with an existing Chromium binary can set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

| Regression | Check |
| --- | --- |
| Shifted or invalid colors, blank fallback, lost position | Normalize palette bytes in Vitest. Exercise the mobile gallery without WebGL or audio, then force repeated context loss in a separate WebGL session. |
| Stale results after edits or failed runs | Delay old worker replies in React tests. In Chromium, use the Monaco editor, cancel or fail a real run, recover and inspect the new result. |
| Untrusted or incomplete traces | Test handshake, IDs, event schemas, sequence and cumulative limits with deterministic port messages. Run real JS and Pyodide fixtures, remove a Python asset for one attempt and verify retry and draft preservation. |
| Privacy regression | Intercept the two provider scripts locally. Check initial denial, consent, redaction and withdrawal through the callbacks the SDKs retain. |
| Database outage | Force an unavailable loopback database and check the bundled catalog, localized deep links and execution of sample code. |
| Project visibility | Start a new app process with a disposable PostgreSQL service. Check reads before publication, after edits and after revocation for the owner, another user and anonymous visitors. |
| Broken entry flow or loading too much JS | Enforce the Home budget at two sizes, open the selected tree step, edit a weighted graph and complete a guided replay. |

The default run intentionally disconnects PostgreSQL. Main CI then runs `pnpm test:critical` again with `PLAYGROUND_CACHE_FIXTURE=true` to select only the catalog test. This second mode writes synthetic projects to a disposable database. Use it only with a fresh local `dstruct_test` database, with `DATABASE_URL` and `DIRECT_DATABASE_URL` both set to that database. Initialize it with `pnpm exec prisma db push`. The catalog test checks the loopback addresses before creating fixtures. Neither mode needs production credentials.

The browser fixtures use synthetic inputs and static assets. They provide regression coverage only. Keep the separate hosted checks, independent held-out cases and physical-device validation in the [runner release plan](../scripts/runner/README.md).

## Home and observed playback checks for #246 and #309

Windows 10.0.26300, Playwright Chromium 156.0.8078.4. The table compares cold local production builds of `2d9580ff` and `7f811787` with reduced motion, WebGL2 and non-essential cookies declined. Each row represents one fresh context per build. These LCP samples vary with local load and cannot establish a field percentile or a trend.

| Viewport | JS bytes before → after | LCP ms before → after | CLS before → after |
| --- | ---: | ---: | ---: |
| 390 × 844 | 334817 → 334815 | 496 → 336 | 0 → 0 |
| 1212 × 799 | 334817 → 334815 | 316 → 524 | 0 → 0 |
| 1440 × 920 | 334817 → 334815 | 336 → 372 | 0 → 0 |

All six loads recorded two long tasks and zero matching editor, Python or analytics resources. The 450000-byte JS ceiling applies to local builds. The hosted baseline at `09aa191e` passed eight Chromium checks including the same viewports, keyboard activation of the laptop code panel, playback with the panel open, phone gesture emulation, unavailable WebGL and audio, and repeated context loss. The local suite also exercised Back after a changed JS or Python run in all four families, consent denial and withdrawal, and keyboard focus return.

In `scene/live.test.ts`, enabling reduced motion during a transition previously left the old cursor painted on the next frame. The new test switches preferences 48 ms into the transition, verifies the destination within 20 ms, then checks that no additional paints occur for 400 ms. The two-origin browser tests in `sandbox-sound.spec.ts` observed a non-silent Web Audio buffer for a recorded swap and another for reverse. Replacing the object without evidence of a swap, changing granularity and stepping while muted produced no extra cues. Keyboard stepping with unavailable audio retained the source and pinned values.

Still required on physical Android Chrome and iOS Safari are first-touch and rotation checks, sustained frame and memory measurements, assistive technology and listening through speakers or headphones. Browser buffer inspection cannot establish perceived timing, stereo direction or comfort. If motion regresses, restore the previous live transition driver from `2d9580ff` and rerun the scene and sound checks. The independent rendering and sound switches above remain available without changing guest execution.

## Vercel preview checks

GitHub receives a separate deployment status for each Vercel project. The browser workflow accepts successful public app previews from Vercel, including the project-specific `Preview – dstruct` label. It checks out the deployed SHA. Keep the app hostname suffix in sync if the team is renamed. The static runner has a separate release process.

This workflow uses anonymous requests. It fails on HTTP 401 or 403 and never injects a deployment secret into browser requests. If deployment protection is enabled later, provision access restricted to that exact app origin before restoring the hosted checks. The production-build suite above runs independently of Vercel.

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

## Home provider boundary

Keep one document root. The root still reads the proxy request header to set language and direction. In the production build Next reports dynamic rendering for `/` and localized Home paths. The hero, scene links and FAQ arrive in the server HTML, even with JavaScript disabled. This change does not convert the site to static export.

The Home page loads the locale dictionary, the shared consent owner, an SSR header, links and the interactive studio. A native dialog requests account state on demand. New locale navigation also updates the persistent document language and direction. App and marketing route groups still own session hydration, request device hints, Redux, notifications and application data providers. Daily, Playground, Privacy, Projects and Profile keep their existing consumers. Home does not fetch the session before menu intent. Consent persistence failures are announced in the banner.

Use the default Turbopack build for the two rollback switches. The build alias keeps the application provider graph out of the default entry. In the same local setup the first provider split with a server dynamic import transferred 984,098 JS bytes. The separate default entry plus #289 transferred 312,914 bytes at both viewports after the stage loaded, about 74% less than the earlier playable Home sample. Single desktop and mobile LCP observations were 2,672 and 840 ms. The timing samples vary under build load. Keep the smaller payload and continue field verification before claiming a rendering improvement. Test the menu, keyboard return, no-JavaScript HTML, locale change, Privacy return and context restoration with `e2e/home-shell.spec.ts` and `e2e/home-webgl-nav.spec.ts`.

## Reading consented event counts

When enabled, the document can emit each stage once. The clock begins with an eligible consented entry. Withdrawal clears memory. No visit identifier is stored. WebDriver sessions, unsupported pages, denied consent and automatic playback are excluded. The fields describe a broad entry route, viewport, edition source, language, outcome and elapsed whole seconds capped at 121. Never add a user identifier, full URL, problem name, query, source, input, result or error string.

For one fixed deployment window, group aggregate event counts by entry route. Divide the count of `playback_activated` by `playback_entry`. A successful result panel and deliberate live step or seek must occur in the same run within 120 seconds. Entries that never reach the editor remain in the denominator. `playback_demo` measures intentional interaction with a recording separately. Compare `playback_edit` with `playback_rerun` for the edit loop. For Daily use `playback_open_exact` over `playback_daily_exact` and `playback_open_related` over `playback_daily_related`, retaining `playback_daily_none` for coverage.

The measure is per consented document. A reload starts over and an app navigation that replaces the document can break attribution. An eligible visit after a previous visit is indistinguishable from a first visit. This cannot measure unique first-time users or seven-day returns. No real visitor baseline has been inferred from local tests.

Set `DSTRUCT_CHECK_HOME_BUDGET=1` on a production build test against `127.0.0.1` to enforce the 450,000-byte cold Home JavaScript ceiling. Exclude both legacy variant builds from this check.
