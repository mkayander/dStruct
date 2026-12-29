# Observed structures in Playground

The local workspace uses the same scene, camera and session sound preference as Studio. The projection takes only inert recorded values. It cannot run code, fetch data, change the original arguments or choose an algorithm by name. A scalar-only run uses the inspector without loading Three.js.

## Supported views

- Dense finite number lists of up to 60 entries use indexed bars. Short lists of numbers or nonempty strings support ordered slots, a stack with its top last, or a queue with its front first. These are display choices. A change to several slots does not prove a dequeue or a sort.
- A complete rectangular numeric matrix uses a grid. An array of pairs stays a matrix unless the user chooses **Directed edge list**. Each edge has two endpoints and an optional finite weight, including zero. **Adjacency list** indexes vertices from zero. Each row lists targets or pairs of target and weight. Empty rows preserve isolated vertices. The existing field mapping handles lists of records.
- Graph layouts sort IDs, preserving positions for weight changes and reordered inputs. Small diagrams allow at most 16 vertices and 32 directed edges. Loops, parallel edges, incomplete endpoints and ambiguous labels use text. The view does not infer a path, visited set or edge history from unrelated locals.
- Short scalar records, Map entries with unique display keys and Set members use labeled tiles. Small complete nodes containing `val` or `value` with `next` or both `left` and `right` use connected diagrams. Cycles, shared children and incomplete nodes keep the inspection fallback.
- The capture budget may prevent projection well before the layout limit. The bounded 15×15 workload intentionally exercises this case. Toggle **3D** for the same recorded value in text. Context loss uses Canvas when possible. A temporary text step detaches the canvas and reuses the renderer at the next drawable step. A rerun releases the renderer.

The transition planner compares the same object identity on both sides of the committed cursor. Slot, cell, field or node IDs anchor the comparison. Two distinct overwritten slots must exchange values in that step before the renderer draws an exchange. An intermediate duplicate remains inspectable. Long seeks draw the target immediately. The cue player emits at most one sound per change and coalesces rapid scrub previews. Reduced motion skips interpolation.

## Running the measurements

Start the two loopback services in [the runner instructions](../scripts/runner/README.md). Use a new Playwright profile per command. The first run includes empty-interpreter startup unless the mode is `prepared`. An explicit preparation creates a fresh VM before each press of Run. Mode `off` disables recording. The workload choices are `stack`, `scalar`, `sort`, `grid`, `graph`, `error`, `long` and `stop`. The latter runs a recovery case after each cancellation. All use synthetic development fixtures.

```sh
pnpm exec playwright test -c playwright.sandbox.config.ts e2e/sandbox-visuals.spec.ts
node scripts/runner/first-step.mjs chromium javascript stack 51 warm
node scripts/runner/first-step.mjs chromium python stack 31 warm --phone
node scripts/runner/first-step.mjs chromium python stack 31 prepared --phone
node scripts/runner/first-step.mjs chromium javascript stop 4 warm
node scripts/runner/first-step.mjs chromium python stop 4 warm --phone
node scripts/runner/first-step.mjs firefox javascript stack 3 warm
node scripts/runner/first-step.mjs webkit python stack 3 warm
```

The timing harness uses the plain-text editor in Playground. It samples a visible completed write on an animation frame and checks the canvas cursor after the renderer submits that state. The stack fixture additionally checks the actual first change and original line. Reports contain only coarse numeric measurements, fixture names and status. Browser frame callbacks measure responsiveness, not GPU throughput. The Chromium heap estimate is coarse, excludes some worker memory and cannot establish the absence of a leak. The 30 seek samples alternate between the first and last steps and include two animation frames.

## Local development observations

Windows, Next development server, protocol 3 integration based on v1.407.0. WebGL2 results in milliseconds. Fresh browser context, loopback assets, normal browser cache on subsequent runs. The first attempt is separate from the repeat p95. Desktop viewport was 1400×940. Phone viewport was 390×844 emulation. Firefox and WebKit repeat counts are smoke samples. These measurements span incremental development builds and should be repeated on the release candidate.

| Browser and workload | Correct runs | First inspector / scene | Repeat p95 inspector / scene | Repeat p95 VM ready |
| --- | ---: | ---: | ---: | ---: |
| Chromium 156, JS desktop | 51/51 | 201 / 302 | 179 / 195 | 122 |
| Chromium 156, Python phone | 31/31 | 1009 / 1096 | 1751 / 1778 | 1690 |
| Chromium 156, Python phone, prepared | 31/31 | 52 / 134 | 70 / 72 | 1376 before Run |
| Firefox 157, JS desktop | 3/3 | 173 / 674 | 176 / 517 | 134 |
| Firefox 157, Python desktop | 3/3 | 1388 / 1758 | 1272 / 1557 | 1240 |
| WebKit 27.2, JS desktop | 3/3 | 202 / 760 | 227 / 391 | 131 |
| WebKit 27.2, Python desktop | 3/3 | 1567 / 2263 | 1320 / 1497 | 1223 |

- Reusing the renderer for transient scalar steps reduced JS seek p95 from 331 to 22 ms in Firefox and 250 to 32 ms in WebKit. Chromium measured 117 ms for JS and 134 ms for Python before this change. Chromium delivered 59–60 animation frame callbacks per second in the playback sample.
- In Chromium with recording off, all three trials per language returned the expected result without a scene. Repeat p95 completion was 239 ms for JS and 1437 ms for Python.
- The cancellation check after adding a bounded grace period recovered on all four attempts per language. Repeat p95 Stop feedback and iframe removal were 17 ms for JS and 16 ms for Python. Playwright reported the worker close event much later at 2015 ms and 2008 ms respectively. The worker close event is an external observation. The precise instant when guest CPU use ends remains unknown.
- Python startup dominates the unprepared case and misses the target. Preparing on explicit intent helps after Run but does not remove that cost. Public access remains on hold. Physical Android and iOS, independent holdout validation, security review, production-like networking and direct GPU and whole-process retained-memory measurements remain outstanding.

## Optional Chromium memory check

Run the following separately from latency benchmarks. Each command opens a clean local browser, checks the first stack mutation and scene after every run, then interrupts a loop and retries. The script collects garbage twice at each checkpoint and reads `Performance.getMetrics` through the page CDP session. It never writes a heap dump.

```sh
node scripts/runner/memory.mjs javascript 50
node scripts/runner/memory.mjs python 20
```

Local production-mode Next server with `DSTRUCT_LOCAL_RUNNER=1`, Chromium 156.0.8078.4 on Windows, 1400×940 viewport. Three successful runs preceded the baseline in each fresh profile. Other local tests ran concurrently. These numbers measure the application's renderer heap only. Worker heaps, WebAssembly linear memory and GPU allocations are outside this measurement.

| Language | Repeats | Baseline JS bytes | Final JS bytes | Change | DOM nodes at each checkpoint | Listeners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| JavaScript | 50 | 25,505,684 | 26,351,892 | +846,208 | 677 | 659 |
| Python | 20 | 25,712,044 | 26,778,252 | +1,066,208 | 660 | 658 |

Every ten-run checkpoint had one scene canvas and zero attached runner frames or Playwright-reported runner workers. At Stop feedback, each profile still reported one frame and one worker. Waiting for both to disappear took another 2017 ms for JS and 2008 ms for Python. The stopped checkpoint had zero canvases. Both retries produced the expected result and one canvas. DOM counts after retry were 700 and 683 respectively, each 23 above the baseline. The bounded samples do not establish that memory use plateaus. Repeat on the release build and investigate any sustained growth before opening public access.

## Production-mode local rerun

The candidate with the locally served editor used Next's production server, Chromium 156.0.8078.4 on Windows, WebGL2 and loopback assets. Other functional tests ran concurrently. Each row used a fresh browser, a plain editor and 31 correct stack runs with a new VM every time. Times are milliseconds. Repeat percentiles exclude the first run. A prepared run measures from pressing Run after explicit preparation. That preparation itself costs time.

| Workload | First inspector / scene | Repeat p95 inspector / scene | Repeat p95 ready or preparation | Seek p95 |
| --- | ---: | ---: | ---: | ---: |
| JS, 1400×940 | 148 / 234 | 223 / 225 | 141 | 35 |
| Python, 390×844 emulation | 1197 / 1270 | 1679 / 1679 | 1583 | 35 |
| Python, 390×844 emulation, prepared | 57 / 135 | 72 / 76 | 1369 before Run | 35 |

The inspector and submitted scene matched on all 93 runs. All three samples recorded 60 animation callbacks per second with no callback interval above 34 ms during the playback window. Unprepared Python still misses the one-second target. These measurements do not establish frame presentation on a physical display.

Both 50-repeat memory checks used the desktop viewport after three warm-ups. The app heap grew from 25,575,088 to 26,528,336 bytes in JavaScript and from 26,109,168 to 27,218,772 bytes in Python. At each ten-run checkpoint JS had 708 DOM nodes and 663 listeners. Python had 692 and 662. Both had zero runner frames and workers and one scene canvas. After Stop feedback the worker close event took another 2024 ms for JS and 2014 ms for Python. Both retried successfully. A positive heap delta in both samples warrants further investigation on longer workloads.
