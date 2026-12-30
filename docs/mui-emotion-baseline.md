# UI migration measurements

Before the mobile tabs change, commit `fc9c873a`. Three fresh Chromium contexts per size on the local Next production build with reduced motion. In each context, load Home to the visible renderer, then navigate directly to `/playground/studio-quick-sort-v1/case-1/solution-1?view=code&demo=sort-v1` and wait for the visible Monaco editor. The second load can reuse Home resources. Numbers are medians at those milestones. Timings are local observations, not field performance or a measure of input responsiveness.

| View | JS transfer (bytes) | CSS transfer (bytes) | LCP so far (ms) | CLS so far | Visible (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home 390×844 | 331643 | 14152 | 336 | 0 | 678 |
| Playground 390×844 | 2038372 | 117957 | 280 | 0.118 | 1720 |
| Home 1440×920 | 331643 | 14152 | 444 | 0 | 851 |
| Playground 1440×920 | 2038372 | 117957 | 272 | 0.157 | 1645 |

Resource Timing transferSize includes headers. Sum URL paths ending in .js and .css separately. Record the last largest-contentful-paint and sum layout-shift values without recent input. Home had zero Emotion style tags. Playground had 9–11. No page errors were observed. One initial Home run took 16.8 seconds. Compare bytes on the same host and inspect traces before attributing layout shifts or timing changes to styling.

The [active inventory](mui-emotion-inventory.md) records source paths, including tests and the snackbar CSS comment. The CI boundary check compares that list to source files. It cannot prove the absence of transitive dependencies in chunks. Confirm the production bundle independently before removing providers.
