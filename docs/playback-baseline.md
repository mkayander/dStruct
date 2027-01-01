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
