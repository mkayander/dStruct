# Playground recording checkpoints

The Steps slider projects the active run’s protocol 3 events. Details exposes the full raw event sequence. Both read the same cursor. Switching pauses playback without invoking a guest, replacing the scene, seeking, or requesting a cue. To use the original playback behavior, choose Details.

Consecutive observations without changes in a known invocation form the context for the next observed write. Each range ends at one actual event. Calls, returns, errors, incomplete history, output, unscoped color cues and individual writes keep independent positions. An optional set of raw stop indices also forces independent positions. The transport does not offer a breakpoint editor. After switching back from the middle of a group, Next reaches its committed event before continuing.

The index consists of two unsigned 16-bit tables with four bytes of backing storage per raw event, at most 1,024 bytes under the current 256-event limit. That figure excludes object headers, source, and the shared recording. Protocol 3 supplies no wall-clock timestamp. The unit test reconstructs a serialized fixture at each cursor. Production does not persist guest recordings across page reloads.

## Quick Sort measurements

Local Chromium on Windows, production build with two loopback origins, 390 × 844 emulation, reduced motion. Use the Studio Quick Sort function and its swap helper with arguments `[[38,4,1,7,31],0,4]`. For Python use the corresponding two-pointer translation with separate statements for the two initial pointers and the same three-assignment swap. On each slider, count advances from Home to the first array write inside swap.

| Language   | Events | Steps | Advances in Details | Advances in Steps | Index storage | Details seek p95 | Steps seek p95 |
| ---------- | -----: | ----: | ------------------: | ----------------: | ------------: | ---------------: | -------------: |
| JavaScript |     67 |    64 |                   7 |                 7 |         268 B |          18.0 ms |        17.3 ms |
| Python     |    128 |    83 |                  20 |                12 |         512 B |          17.4 ms |        18.0 ms |

The first slot changed from 38 to 1. QuickJS already elides many unchanged condition observations. These timings cover input dispatch through the next animation frame for 30 seeks per mode, using target `(13 * iteration) % count`. They include browser scheduling and do not measure physical device performance.

## Comparing visits

The optional observation reads only a completed, successful, untruncated recording. It recognizes a one-line while comparison of two distinct named integer bindings followed by a simple assignment as the first body statement. The test may have a simple iteration cap. It compares three observed completions of that statement in one invocation because the JavaScript recorder can elide unchanged loop tests. Intervening changes to the bounds, changed objects, missing bindings or call boundaries invalidate the candidate. A gap, exception or partial history suppresses the note.

A deliberate wait can produce the same evidence. The note never judges correctness or recommends an edit. It can be dismissed. Visit navigation reuses the ordinary cursor and offers a return to the original step. Remove VisitNote from ReplayPanel to disable this rule independently.

The two-language browser cases exercise a bounded stationary interval and a correction with keyboard controls, including narrow-screen Canvas fallback. Five independent learner sessions and physical-device measurements remain separate field work. No learner data was collected.
