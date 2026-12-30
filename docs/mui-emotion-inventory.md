# UI migration outcome

The [migration plan](mui-emotion-migration.md) started at `1b11f67e`. No application, test or fallback files remain on MUI, Emotion or notistack. The [CI guard](../scripts/check-ui-boundaries.mjs) checks source files, direct dependencies and ESLint fixtures. The pnpm workspace lockfile has no entries for those packages. Keep checking emitted assets when dependencies change.

| Routes | Remaining consumers | Decision and verification |
| --- | --- | --- |
| Home | None | Keep the lightweight Studio entry and its transfer budget. |
| Playground | None | Keep the editor mounted across tab changes. Verify code, live input, playback, Pip, output and project navigation. |
| Benchmark and Profile | None | Use lazy SVG charts with a value table. Check keyboard navigation and authenticated account settings. |
| Daily, Privacy, Projects and both rollback variants | None | Use the shared static styles and native controls. Verify SSR, locale switching, consent and mobile navigation. |

## Local production build comparison

Repeat the [baseline protocol](mui-emotion-baseline.md) with both fallback flags unset. The table shows medians of three Chromium contexts per size after provider removal. The editor visit can reuse cached Home assets. LCP and CLS stop at the visibility milestone. Timings depend on the machine and cache.

| View | JS transfer (bytes) | CSS transfer (bytes) | LCP so far (ms) | CLS so far | Visible (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home 390×844 | 332443 | 17438 | 288 | 0 | 478 |
| Playground 390×844 | 1795312 | 120389 | 96 | 0.037 | 944 |
| Home 1440×920 | 332443 | 17438 | 288 | 0 | 489 |
| Playground 1440×920 | 1795312 | 120389 | 80 | 0 | 986 |

Compared with `fc9c873a`, Playground transferred 243,060 fewer JS bytes and 2,432 additional CSS bytes. Home grew by 800 JS bytes and 3,286 CSS bytes, within its 450,000-byte JS ceiling. The comparison spans multiple changes including #335. It does not isolate a single library's cost. Both routes recorded zero Emotion style tags. A scan of the default client chunks found no MUI or Emotion runtime markers.

## Rollback

For a shell or provider regression, restore the last green deployment of `51623f5c` and revert the final squash commit including its lockfile. For Home-only changes, see [the separately built alternatives](playback-verification.md). Both variants use the migrated UI. Neither restores the old styling runtime.
