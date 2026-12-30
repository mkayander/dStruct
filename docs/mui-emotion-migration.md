# MUI and Emotion migration

Start with **1 and 2**. The first code change replaces the three mobile Playground tabs. It exercises focus, touch, RTL and view state without moving a provider. The remaining work is ordered by dependency. Each numbered section can span several PRs. Ship one independently reversible change per PR.

[Studio UI](../vibe-docs/Studio-UI.md) governs styling. [#72](https://github.com/mkayander/dStruct/issues/72) sets product order. [#274](https://github.com/mkayander/dStruct/issues/274) owns Playground integration. [#278](https://github.com/mkayander/dStruct/issues/278) leaves complete removal conditional. This plan specifies the full path and keeps that decision explicit. No replacement design library is assumed.

## Handoff and ordering

| Step | Start when | Deliverable and tracking |
| --- | --- | --- |
| 1 | Now | Route evidence and CI import checks (#267, #268, #273, #276) |
| 2 | Base measurements recorded and mobile behavior agreed in #225 | One navbar PR under #270 and #274. Native tabs need no external package. Record the native decision in #271. |
| 3 | 2 passes on the active layout | Separate loading and layout PRs under #274. Preserve the breakpoint contract. |
| 4 and 5 | 3 is stable, #269 token roles verified | Separate editor, output and renderer PRs. Coordinate with #239 and #258. One owner edits each shared file. |
| 6 | 1 complete | Notification adapter, progress callers, consent tests, then provider cleanup |
| 7 | 4 form components ready | Browser and projects page PRs under #230 |
| 8 | 1 complete, shared inputs from 4 available | Separate profile and chart PRs after the #278 cost review |
| 9 | 6 and 7 complete, fallback decision recorded | Menu, marketing and fallback PRs (#272, #229, #246) |
| 10 | 3–9 complete, no remaining legacy route needs the providers | Remove providers first, then packages and config. Close #278 with verified evidence. |

At the baseline, the five existing mobile phase tests and the UI boundary fixture pass. Re-run them on the new base. Treat route timings, indirect module attribution, device checks and additional keyboard cases as work to execute, not completed evidence. Link each PR to [the UI roadmap](https://github.com/mkayander/dStruct/issues/72) and its relevant tracking issue.

## 1. Capture the baseline and prevent new consumers

At `1b11f67e`, 139 tracked files under `src` reference MUI or Emotion. Including notistack adds nine import sites and one CSS comment. The [file inventory](mui-emotion-inventory.md) assigns all 149 paths to a step. Counts include tests, types and optional legacy builds. They do not measure downloaded code. Record new paths and reassign moved files before starting each slice.

- Reproduce the inventory with `git grep -l -E '(@mui/|@emotion/|notistack)' -- src`. Also search for `#/themes`, `shared/emotion`, `StateThemeProvider`, `useMediaQuery`, `.Mui`, `sx=`, re-exports and dynamic imports. Follow dependencies from each route through loading and error states, including both locale trees. Inspect third-party peers with `pnpm why @mui/material` and `pnpm why @emotion/react`.
- Extend the existing restricted imports in `eslint.config.mjs` to each converted file or completed folder. Add positive and negative fixtures in `scripts/check-ui-boundaries.mjs` in the same PR. Block imports through shared barrels and legacy theme utilities. Keep an unmigrated neighbor working. For CI, compare the scanned path set with the inventory and fail on new consumers. Remove completed paths from the active list. Never use a lower total to excuse a new dependency elsewhere.
- Use matching production builds of base and candidate with identical data and flags. Take three fresh contexts per viewport at 390×844 and 1440×920. Record median transferred JS, CSS, LCP and CLS, hydration errors and time to the first successful interaction. Separate initial load from interaction and prefetch. Use production module analysis plus the actual requested chunk URLs to identify indirect imports. Hashed filenames and missing style tags alone cannot establish absence.
- Capture Home, Home → Playground → Back, a project deep link and the affected route. Include loading, empty, error and signed-in states where applicable. Save screenshots and traces with the PR. Hold the change on any new eager legacy dependency, hydration error or failed interaction. Investigate increased transfer and require a measured reason before accepting it. Enforce the existing default Home limit of **less than 450,000 JS bytes** on local production. Keep editor assets and pre-consent analytics at zero there.
- Use semantic elements and CSS Modules with direct imports from `src/shared/ui/studio/Controls.tsx`. Reuse Control, Glyph and Select. Add a shared control only with a real caller and provider-free test. Keep new copy in English with locale fallback. Change tokens in `src/shared/design-system/tokens/tokens.ts` and regenerate with `pnpm exec tsx scripts/design-tokens.ts`. Preserve existing theme variants and scene colors. Keep visual token changes separate from component rewrites.

## 2. First PR — mobile phase tabs

**Files** — `src/features/playground/ui/MobilePhaseNavBar.tsx`, its adjacent CSS Module and `__tests__/MobilePhaseNavBar.test.tsx`. In `MobilePlayground.tsx` touch only panel semantics and focus handling. Add a browser regression to the existing Playground navigation suite. Include the import restriction for the converted navbar.

1. Run the existing tests before editing. Capture Browse without a project, Code with a draft and Results after a successful run. Keep `MOBILE_PHASE_NAV_HEIGHT` at 44, the safe area, viewport keyboard handling, overlay order, rounded corners and equal widths. Use a direct i18n hook import and update its mock.
2. Replace Box, Tabs, Tab, useTheme and glassOverlaySx with a labelled tablist of native buttons. Preserve `PLAYGROUND_VIEWS`, labels, `useMobilePlaygroundView`, existing callbacks and `selectCallstackIsReady`. Keep Code disabled without a slug and Results disabled without a trace. Use stable IDs, aria-selected, aria-controls and labelled tabpanels for the existing browse-view, code-view and results-view elements. Keep inactive panels inert and mounted. Maintain page landmarks.
3. Put one enabled tab in the Tab order. Left/Right move focus among enabled tabs with RTL reversal and wrap. Home/End reach the first/last enabled trigger. Enter/Space activate once via native click. Reconcile selection with Back and Run without stealing focus from the editor. If a focused trigger becomes disabled, move focus to the selected enabled trigger or Browse.
4. Remove ThemeProvider from the navbar test. Keep the existing five behaviors and add keyboard, disabled skipping, RTL, focus recovery, selected state and panel linkage tests. In a browser edit a line, switch views, return, undo, run and go Back. Assert the same Monaco model and preserved text, one live editor and no focus in hidden content. Verify no horizontal overflow at 320px or keyboard overlap at 568×320. Revert this PR alone if any of these break.

## Delivery sequence

Steps 3–5 share the mounted Playground. Finish 3 before integrating 4 or 5. Step 6 can start after 1, with one owner for notification hooks. Step 7 can start after the form controls in 4. Coordinate edits to shared files through their assigned step. The inventory assigns final cleanup ownership, not permission to delay removing an earlier dependency. Introduce the static replacement when its first caller moves and keep the legacy adapter until its last caller moves.

### 3. Playground layout and responsive behavior

- Convert panel wrappers, loading skeletons and split handles first. Then convert mobile Browse, Code and Results shells and desktop layout. Keep the same component keys, parentage, mounted hidden views, split ratios, resize keyboard controls and focus restoration. Preserve scroll position and history across project and locale navigation.
- Replace styling-only breakpoints with CSS. For behavior that depends on width, preserve the current server device hint and first client snapshot before subscribing to matchMedia. Preserve the small breakpoint and the coarse-pointer landscape query at up to 1024×540 in usePlaygroundMobileLayout. Test desktop SSR on a narrow client and the inverse. Verify rotation, virtual keyboard, safe areas and no double Monaco mount. Do not remove the theme-level SSR matcher while legacy consumers remain.

### 4. Editing, cases and arguments

- Move native inputs, language and type selects, error descriptions and buttons first. Then migrate case/solution tabs, edit dialogs, JSON and draggable arguments. Preserve stable item IDs, validation, unsaved edits, reorder via keyboard and pointer, and cancellation. Keep Monaco, Redux and execution lifecycle unchanged.
- Prefer native dialog with focus return, Escape, scroll restoration and one backdrop. Reproduce a specific failure before invoking [#271](https://github.com/mkayander/dStruct/issues/271) for a headless adapter. Test nested overlays, disappearing triggers, IME input, pending submission, invalid JSON, Save and Cancel. Retain lab tabs until output, tree and project callers also move.

### 5. Playback, output and structures

Move player controls and tabs, then output and callstack tables, then node and collection rendering. Derive color roles from existing tokens, including focus and changed values. Keep coordinates, scene lifetime, counters, audio and trace events unchanged. Compare identical operations in 2D and 3D, Step, Back, seek and replay after a second run. Assert the active line, frame, values and accessible output agree, with one active canvas where expected. Test reduced motion, narrow tables and WebGL loss. Keep the per-frame loop outside React.

### 6. Notifications and consent

Separate the notification contract from the renderer. Preserve keyed updates, progress, deduplication, max four visible, closability, safe-area offsets, live-region priority and cleanup on failure, cancellation, navigation and sign-out. Migrate Python and benchmark progress before removing old provider plumbing. Exercise fast and slow runs, retries and banner dismissal. Consent must persist across shells without duplicate analytics. Verify notistack's actual dependency graph. Retain it if independent and accessible, or replace its adapter before removing the package. Document that decision separately.

### 7. Project browser and library

Move search, filters, chips, skeletons and empty states before list items, project details, dialogs and the projects page. Preserve debouncing, clearing filters, pagination, keyboard selection, focus after closing, deep links, Back and authorization. Test private, published and revoked fixture projects, anonymous browsing and a slow or unavailable API. Check both the standalone page and embedded browser.

### 8. Profile and benchmarks

Migrate profile loading, settings, validation and stats independently from charts. Test login, logout, failed save and switching users without leaking state. Isolate BenchmarkChart and measure its async chunk. For full removal replace LineChart with a responsive SVG plot using the same data model and a labelled table. Preserve series names, units, scale, legend, accessible point details, empty and single-value cases, and high contrast. Compare plotted coordinates and table values against deterministic fixtures before retiring X Charts.

### 9. Shell, marketing and legacy rollback

- Move shared app bar, menu, footer, theme switch and scroll layout. Cover signed-in and anonymous menus, Escape, route changes and focus return. Migrate Daily loading, privacy content and both default and localized marketing loading trees. Test Home → Privacy → Back, Daily → Profile, locale change, no-JS Home, consent and direct reloads. Preserve streaming and instant navigation.
- Treat old landing components as reachable while `DSTRUCT_LEGACY_HOME=1` or `DSTRUCT_LEGACY_SHELL=1` can select them. Build each variant separately and smoke-test it. Either migrate the remaining fallback or retire it in a dedicated PR after proving rollback to a known-good deployment. Remove the corresponding aliases, obsolete tests and outdated instructions together. Never silently disable a working fallback.

### 10. Remove providers and dependencies last

Review [#278](https://github.com/mkayander/dStruct/issues/278) after the Home and Playground evidence is available. For each remaining consumer record the route, eager/lazy bytes, accessibility risk, replacement, estimate and owner. Default to the full sequence below for a removal target. If a legacy screen stays, keep its providers scoped to that subtree, pin the supported versions in the decision record and enforce the import boundary. Report that outcome as partial migration.

1. Extract the SSR device type and matching logic still needed by RuntimeDeviceHintContext from `src/themes.ts`. Preserve its tests. Replace required CssBaseline behavior with explicit scoped styles for box sizing, margins, typography, focus, form controls and color scheme. Compare before and after at hydration, including dialogs and portals. Remove unused icon and style helpers only after finding their last consumers.
2. Remove StateThemeProvider and the obsolete cache wrapper from AppRootLayoutClient after all callers and fallbacks are independent. Keep session, per-viewer tRPC keys, Redux, i18n, consent, Apollo hydration and runtime device hints in their current lifetimes. Confirm provider-free render tests for each migrated branch. Remove old cache utilities, test decorators and theme imports. Check global styles and generated chunks for residual dependencies.
3. Drop unused optimization and transpilation entries in `next.config.mjs`, stale MUI exceptions in `pnpm-workspace.yaml` and package references in tests and tooling. With the last consumers gone, use pnpm to remove @mui/icons-material, @mui/lab, @mui/material, @mui/material-nextjs, @mui/x-charts, @emotion/cache, @emotion/react, @emotion/server and @emotion/styled. Regenerate the lockfile with the pinned pnpm version. Inspect remaining transitive paths individually, including workspace packages. Do not edit the lockfile by hand.
4. Prove a clean frozen install in a fresh checkout with local development prerequisites. No application, test or fallback consumer may rely on MUI or the Emotion runtime. No shipped route may contain either. Document unrelated transitive utilities separately. Keep the import restrictions, update Studio UI and [playback verification](playback-verification.md), then attach the final route comparison to #278.

## Checks and rollback

Use Node 24, the repository pnpm version, local fixtures and a disposable database. Read the bundled Next.js guides for the changed APIs and follow AGENTS.md. Keep the hosted runner settings unchanged. For the first PR run these from the root.

```sh
pnpm exec vitest run src/features/playground/ui/__tests__/MobilePhaseNavBar.test.tsx
node scripts/check-ui-boundaries.mjs
pnpm test:e2e e2e/playground-monaco-nav.spec.ts e2e/instant-playground-nav.spec.ts
```

For each slice run `pnpm lint`, `pnpm test:ci`, the affected suites below and the production checks in [playback verification](playback-verification.md). In a clean build run `pnpm build` then `pnpm test:critical`. To repeat the Home budget independently, start `pnpm start -p 3114` after building, set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3114` and `DSTRUCT_CHECK_HOME_BUDGET=1` in the test process and run `pnpm test:e2e e2e/home-budget.spec.ts`. Omit legacy switches. Use the same build settings for the comparison.

| Steps | Existing browser suites under `e2e/` | Add coverage where missing |
| --- | --- | --- |
| 1–3 | home-budget, home-shell, playground-monaco-nav, instant-playground-nav | SSR mismatch, keyboard tab order, mounted model and undo |
| 4–5 | studio, studio-recovery, live-structures, sandbox-monaco, sandbox-parity | Dialog return, reorder, repeated runs and selected frame |
| 6–7 | home-shell, project-browser, playground-cache, playground-outage | Toast lifecycle, auth changes and consent return |
| 8–9 | instant-profile-nav, instant-marketing-nav, marketing-content, ssr-header-nav | Chart parity, authenticated settings and rollback variants |
| 10 | Full preview suite and both critical CI runs | Clean install, all locales and production route chunks |

Use the dedicated critical configuration for sandbox and outage specs. For playground-cache use the disposable PostgreSQL setup and PLAYGROUND_CACHE_FIXTURE=true from .github/workflows/main.yml. The standard Playwright config runs Chromium. Run separate Firefox and WebKit checks for converted controls and navigation. Include 320px, 390px, landscape, 1212×799 and wide desktop, RTL, long labels, keyboard-only, reduced motion, forced colors and 44px touch targets. Record real-device and screen-reader results separately from emulation. Use synthetic data for recordings.

**PR evidence** — Include base and candidate SHAs, route and state, changed inventory paths, remaining indirect consumers, build flags, before/after bytes and timings, interaction results, screenshots, known gaps and rollback SHA. The author owns the evidence and rollback. Have the affected surface reviewer verify it before marking the step complete.

**Rollback** — On lost input, remount, auth or consent regression, inaccessible actions, broken hydration or failed budget, stop rollout and restore the last verified deployment. Revert the affected PR and dependent changes in reverse order. Restore package and lock changes together before restoring their consumers. The two Home switches require a rebuild and cover only Home. Recheck the failing journey, Back, draft recovery and cold transfer before resuming.
