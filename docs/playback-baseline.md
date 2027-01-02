# Local Home and playback profile

Use a production Next build on loopback with synthetic configuration. Run `node scripts/playback-profile.mjs 3143` and `node scripts/playback-profile.mjs 3143 --editor` with that server's port. These are opt-in diagnostics. Timings depend on the machine. Keep the existing deterministic transfer and behavior gates in CI.

## Sample

Windows, Node 24, headless Chromium 156.0.8078.4, no throttling, English then Spanish, five contexts per viewport. The production build used #361 plus the grouped playback changes for #313 and #314. Other builds ran concurrently so use this as a reproducibility check. No mobile hardware, learner sessions or field data were used. Each entry gives the median followed by the minimum and maximum.

| Viewport and language | Cold LCP ms   | Repeat LCP ms | Cold long tasks | Cold React commits |
| --------------------- | ------------- | ------------- | --------------- | ------------------ |
| 390 × 844 EN          | 388 (304–496) | 64 (60–136)   | 2 (2–2)         | 12 (11–12)         |
| 390 × 844 ES          | 168 (144–220) | 64 (56–80)    | 2 (1–2)         | 13 (12–13)         |
| 1440 × 920 EN         | 368 (320–388) | 104 (92–156)  | 2 (2–2)         | 11 (11–12)         |
| 1440 × 920 ES         | 196 (164–372) | 116 (100–124) | 1 (1–2)         | 12 (12–13)         |

The sample ends one second after load and a visible renderer. Cold means empty HTTP cache. The Spanish pass follows declining optional cookies in English, with storage retained and HTTP cache cleared. Each repeat is a new document in the same context. All samples transferred 332,759 JS and 18,107 CSS bytes cold, zero on repeat, by same-origin resource timing for .js and .css files. Layout shifts without recent input summed to zero. A test-only React hook counted commits across roots.

| Viewport   | RAF callbacks | p95 frame interval ms | React commits | Privacy → Back ms |
| ---------- | ------------- | --------------------- | ------------- | ----------------- |
| 390 × 844  | 601 (599–601) | 16.7 (16.7–16.8)      | 16 (16–17)    | 273 (189–334)     |
| 1440 × 920 | 410 (401–422) | 33.4 (33.4–33.4)      | 16 (16–16)    | 236 (226–282)     |

The ten seconds after pressing Play on Tree at 1× include idle time after completion. No long tasks occurred in that window. RAF measures browser scheduling, which can differ from actual scene paints. Back measures from history navigation to visible renderer. Investigate desktop paint cost under isolated load before changing animation rates.

## Opening a reviewed example

The editor pass uses a fresh context for each direct navigation. Home visits select Tree and advance once before opening Edit. Both paths wait for a visible Monaco shell and the recorded first step, “Visiting node 2”. The sample does not include editing or starting a runtime.

| Viewport   | From Edit ms     | Direct ms       |
| ---------- | ---------------- | --------------- |
| 390 × 844  | 1123 (1105–1633) | 993 (916–1032)  |
| 1440 × 920 | 1223 (1101–1454) | 1015 (874–1092) |

## Follow-up at 9ca55642

Windows, Node 24, production build with synthetic loopback configuration, headless Chromium 156.0.8078.4. Concurrent builds can affect timings. The touch checks use emulation. No measurements below establish physical device behavior.

### Idle scenes

Run `node scripts/playback-profile.mjs 3143 --idle` against the isolated production build. Each fresh context visits Tree, Maze, Tree, Sorting and Tree, steps forward and back in each, then waits one second before measuring the next two seconds. A test-only React hook counts commits. Weak references to the canvases let Chromium collect unused nodes. The check counts distinct detached canvases still reachable after forced garbage collection. It cannot measure GPU allocations or prove all scene objects were released.

| Viewport   | Sessions | Idle React commits | Retained detached canvases | Mounted canvases |
| ---------- | -------: | ------------------ | -------------------------- | ---------------- |
| 390 × 844  |        5 | 0 (0–0)            | 0 (0–0)                    | 1 (1–1)          |
| 1440 × 920 |        5 | 0 (0–0)            | 0 (0–0)                    | 1 (1–1)          |

The scene runtime schedules idle paints through `ambientClock` only outside active transitions. Its test checks the 24 fps paint ceiling, preference changes, hidden and offscreen suspension, resumption and disposal. The playback row above measures React updates independently of that idle clock.

### Local execution

Use the [first-step harness](observed-visuals.md) on the paired loopback origins with `chromium javascript stack 6 warm --phone` or `chromium python stack 6 warm --phone`. Each language starts in a fresh context. One initial run is shown separately from the median and range of five repeats, all in milliseconds from Run. The 390 × 844 viewport used WebGL2. The inspector requires the expected visible write on the correct source line. The scene must also report the matching rendered cursor.

| Language   | Initial inspector / scene | Repeat inspector | Repeat scene     | Matched |
| ---------- | ------------------------- | ---------------- | ---------------- | ------: |
| JavaScript | 189 / 272                 | 278 (218–290)    | 278 (218–290)    |     6/6 |
| Python     | 1647 / 1755               | 1796 (1533–1952) | 1796 (1533–1952) |     6/6 |

All twelve completed rows reported zero live workers and runner frames. The subsequent seek benchmark compared grouped slider endpoints with raw event positions and reported a stale seek in both languages. These timings use only the completed run rows. No seek timing is claimed for this revision.

### Browser checks

- Eight production Chromium cases passed. Home passed the 450,000-byte script gate and the eager editor and guest asset checks at 390 and 1440. Controls and the editor link were in view at 1212 × 799 and 390 × 844 with reduced motion. WebGL survived Privacy and Back. Without WebGL and audio, stepping and opening the selected example still worked.
- Keyboard focus and both fullscreen rotation paths passed in Chromium and Playwright WebKit on Windows. The separate [device and rollback checks](playback-verification.md) still apply to releases.
- Six Chromium cases checked recorded JavaScript and Python playback on desktop and a reduced-motion phone viewport, including the silent fallback. Switching granularity during a recorded swap preserved its source, cursor and caption and emitted no new cue. Serialized trace reconstruction checks pinned values, invocation, scene and cue at a write, a return and a gap. Recordings remain ephemeral.
- A local extension of the repeated-read fixture checked both guest languages at 568 × 320 with reduced motion. Read cell 6 twice, advance to the first returned cell, record the status and accessible slider text, seek to End and directly back to index 2, then step back. Both paths showed the same route status and accessible position. The previous step restored the second read and its source line. The deliberately incomplete answer stayed incorrect.
