# Pip first session checks

Local production build on January 1, 2027, using #368 and the landscape replay changes from #373. This is a scripted baseline for #224, #235, #321 and #362. No participant data or production analytics were used.

## First move from Home

Each row uses two clean Chromium contexts with reduced motion, the loopback JavaScript runner, a local Home page and no signed-in state. The clock starts on the Home link click after cookie dismissal. Guided uses Show first move and Apply edit. Typed uses a scripted Monaco return-line replacement with the same move. Both explicitly click Run. Measure edit visibility in Monaco and the first confirmation of movement in the replay. Times include Playwright interaction delays and local assets. One sample per path, guided first, so these numbers cannot establish a faster or more effective teaching method.

| CSS viewport | Board top (px) | Guided edit (ms) | Guided move (ms) | Typed edit (ms) | Typed move (ms) |
| ------------ | -------------: | ---------------: | ---------------: | --------------: | --------------: |
| 360 × 800    |            264 |             1550 |             2501 |            1405 |            1898 |
| 390 × 844    |            264 |             1118 |             1488 |            1152 |            1505 |
| 412 × 915    |            264 |             1112 |             1553 |            1224 |            1587 |
| 1366 × 768   |             56 |             1312 |             2234 |            2237 |            2658 |

Eight scripted attempts reached movement. All stopped at an incomplete prefix. The older download-only baseline in #224 used different execution settings, so only compare layout with it.

## Regression coverage

- Run the production Chromium suite with `pnpm exec playwright test -c playwright.critical.config.ts e2e/sandbox-pip.spec.ts e2e/sandbox-flood.spec.ts` after building the app and local runner. Use the two loopback origins configured by the suite.
- The typed scenario checks a fresh guest, unearned prefix, Back, Home resume, no automatic execution, a fixture solver passing two inputs, next level and reload. Separate JavaScript and Python cases cover undo, a deliberate run, wall collisions, repeated reads and partial flood recordings.
- The first-session test passed at 360 × 800 in Chromium, Firefox and WebKit emulation. Phone hardware remains under #310.

## Evidence still needed

For a learner session, record the viewport, release, assistance, time to edit and movement, observed obstacle, correction, and outcome on a changed input without showing the answer. Count second-level starts separately. Observe later voluntary returns only after a full follow-up window. Exclude fixture wins, scripted restarts, example playback and downloads from independent solves and retention. Keep source, answers and identifiers out of the report. No human sessions were observed in this run.

## Optional grid hint study (#224, #382)

Compare the previous visited-cells hint with the optional prediction after one valid move. Use separate first-time learners for each version, the same Escape board and the same neutral prompt. Allow skipping. Record whether the learner opened the hint, explained an ID as a row and column, wrote a conditional and adapted it after inspecting the changed wall. Distinguish an independent explanation or solve from a prompted one and from copying a displayed route. Do not retain code or identifiers.

The loopback check in `e2e/sandbox-grid-hint.spec.ts` exercises both languages, keyboard focus, a preserved Monaco caret, 2D board emphasis, a deliberate conditional read and its returned route. It supplies no learner comprehension or physical phone evidence.

## Consent boundary for #224 and #266

On January 2, 2027, fresh 390 × 844 Chromium, Firefox and WebKit contexts visited Home, Pip and Home again on v1.419.1. Browser interception replaced both measurement scripts with inert responses. There were no script requests before the choice or after rejection. After acceptance each document requested one Analytics script and one Speed Insights script. Neither was requested again on reload after withdrawal. The Chromium request headers included the Playground query even though event URLs passed through the route filter.

The follow-up production build applies strict-origin to document responses. The browser checks in e2e/consent.critical.ts cover same-origin referrers on an editor URL with a synthetic query and on a localized lesson, plus the retained callbacks after withdrawal. No sample submissions or live analytics events are needed.

Count no historical activation rate from this audit. Actual delivery, past duplication, plan eligibility, the share of consenting visitors and coverage of private signed-in sessions remain unknown. Synthetic runs, rejected consent, disabled collection and missing observations cannot establish learner outcomes or abandonment.
