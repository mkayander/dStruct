# On-device execution

All execution, recording and playback happen inside the user's browser. Vercel serves static runtime files from a separate origin. The application only reads release switches. The server never runs, judges or stores submissions. Saving a draft writes only to the user's browser. Inputs, source and results travel through an in-browser MessageChannel. Normal static requests disclose the browser's network address and which language assets were requested. Do not send guest errors, the editor DOM or trace contents to analytics or error reporting.

**Public execution is off by default.** Use non-sensitive fixtures in a clean browser profile until the independent review and release checks below are complete.

## Editor assets

The shared Monaco loader reads the installed editor and language workers from the app's own static files. Install and CI setup copy the locked AMD distribution, license and notices to the ignored `public/generated/monaco` directory. Run `pnpm run ensure-generated-from-install` after switching to this worktree with cached dependencies. No editor CDN is required. The existing app shell still requests a Material Icons stylesheet. The privacy test blocks third-party requests, including that stylesheet, and checks guest data markers, analytics refusal and runner credentials. A local plain-text editor is also available.

## Local execution lab

1. With the locked dependencies installed, start `node scripts/runner/serve.mjs`.
2. Run `DSTRUCT_LOCAL_RUNNER=1 pnpm exec next dev -H 127.0.0.1 -p 3113` in another terminal. For production-mode checks use `pnpm build` then `DSTRUCT_LOCAL_RUNNER=1 pnpm exec next start -H 127.0.0.1 -p 3113`.
3. Visit [Playground](http://localhost:3113/playground?view=sandbox) or use [the plain lab](http://localhost:3113/sandbox-local) for compatibility checks. The app and runner deliberately use distinct hosts. Keep both services bound to loopback. Run `pnpm exec playwright test -c playwright.sandbox.config.ts` with that configuration.

The app accepts exactly one ready handshake from the expected origin and window, transfers a private port, checks protocol, request ID, contiguous batches and lengths, then removes the frame. The runner serves an explicit list of static assets, refuses cookies and authorization headers, and permits framing by the local app alone. Only the bootstrap can fetch the pinned runtime. Each run uses a disposable worker whose response restricts connections and nested workers. The Python lockfile, standard library and WASM are provided in memory. Stop aborts the request. The frame terminates long executions, with an independent app deadline.

### Python preparation and Stop

Selecting Python explicitly in Playground starts one empty interpreter. Editing and restoring a preference do not start one. Run claims the same interpreter even during initialization. Selecting Python again after completion or using **Prepare next run** prepares the next one. Use **Stop** under **Inputs, limits and runtime** to cancel preparation. A switch, navigation, failure or expiry discards the interpreter. The plain lab keeps manual preparation.

Sandbox and Pip use document navigation so an enabled execution page can set COOP and COEP. Ordinary pages and deployments with all switches off receive no isolation grant. The permission names only the configured runner origin. The hosted runner permits cross-origin embedding of its empty entry at the root under COEP. Its CSP still restricts ancestors to https://dstruct.pro. Worker scripts and interpreter data retain same-origin resource policy.

The frame shares one interrupt byte with its disposable worker when supported. Stop signals QuickJS or Pyodide and always requests termination immediately. No shared buffer crosses the app protocol. A hosted job requires both an isolated app document and affirmative interrupt support from the initialized worker via the frame. An older frame or blocked sharing keeps source in the app. Only the local lab permits termination alone as a fallback. Guest code may catch interrupts or remain in native work. Keep both watchdogs for every language.

Python releases bootstrap input references after initialization and drops trace references at the observation cap. For selected built-in containers, the identity table charges shallow size once per object against a cumulative 1 MiB budget. An over-budget preview is marked incomplete. The final result is serialized independently. Nested contents, later growth and user-defined objects can still consume additional memory. The pinned Pyodide 0.29.4 factory receives a 20 MiB initial WebAssembly memory with a 128 MiB maximum. Startup checks that Emscripten uses that buffer before accepting work. The interpreter, standard library in linear memory and Python allocations share this space, so less than 128 MiB is available to guest code. The cap excludes JavaScript objects, virtual filesystem storage outside linear memory, runtime assets and browser overhead. Peak memory and total worker containment remain release concerns.

Run these against the local production build with a fresh browser per command.

```sh
node scripts/runner/first-step.mjs chromium python stack 31 warm --phone
node scripts/runner/first-step.mjs chromium python stack 31 selection --phone
node scripts/runner/first-step.mjs webkit javascript stop 10 warm --phone
node scripts/runner/stop-cpu.mjs javascript 5 both
node scripts/runner/stop-cpu.mjs python 5 both
```

For a repeatable comparison run `stack 51 warm --phone` and `stop 10 warm --phone` separately for each browser and language. The first attempt is excluded from repeated p95. Compare `verified` against the requested count before interpreting timings. Verification requires a matching result, completion, no remaining runner frames or observed live workers and, for traced stack runs, both a visible first mutation and a submitted scene. Stop also requires measured acknowledgement, frame removal and a verified stack retry. Missing timings are not zero. Some engines do not expose cross-origin workers to the page observer. Use the independent CPU and retained-resource diagnostics for lifecycle evidence.

Windows, Chromium 156, loopback production build, synthetic stack, plain editor and 390×844 emulation. Both profiles matched 31/31 outputs, visible writes and submitted scenes. Excluding the first run, p95 Run to inspector / scene was 2978 / 3022 ms without preparation and 125 / 128 ms with selection. The latter allowed two seconds for simulated editing (p95 total lead 2201 ms). Other tests ran concurrently. This moves work before Run and does not establish a faster cold interpreter.

The desktop Stop diagnostic compares the same busy loop with and without iframe isolation. It checks a separate delayed control and five measured runs per cell. At this sample size p95 is the maximum. Chromium reports whole-handler thread CPU. The elapsed time on either side of Stop bounds the post-click share. Other threads and teardown are excluded.

| Worker | Stop to handler exit p95 | Post-Stop thread CPU p95 bounds |
| --- | ---: | ---: |
| JS with interrupt | 22.9 ms | 11–23 ms |
| JS fallback | 2013.8 ms | 1883–1928 ms |
| Python with interrupt | 23.7 ms | 7–24 ms |
| Python fallback | 2016.6 ms | 1926–1962 ms |

### Try a pasted function

Choose **Paste code**, replace the selection, enter `["abbaca"]` and press **Run**. Use **Plain text** if Monaco cannot load.

```js
function reducePairs(text) {
  const pending = []
  for (const letter of text) {
    if (pending.at(-1) === letter) pending.pop()
    else pending.push(letter)
  }
  return pending.join("")
}
```

Pin `pending`. The two pushes show `[a]` and `[a, b]`. The next change should be a pop on line 4. **Previous** restores both characters. Change the comparison to `=== "z"` and run again to see the incorrect result `abbaca`.

For Python, paste this example with `{"word":"abbaca"}` or `["abbaca"]`.

```python
def compact(word):
    trail = []
    for token in word:
        if trail and trail[-1] == token:
            trail.pop()
        else:
            trail.append(token)
    return "".join(trail)
```

## Input and inspection

- Babel and Lezer parse the draft without evaluating default arguments. The runner compiles the original language on Run. Pick an entry when multiple candidates appear. Blank entry runs a script. JavaScript also accepts returned functions, named arrows and instance methods of classes with a no-argument constructor. Python accepts ordinary functions and public instance methods of `Solution`. Use a wrapper for custom construction, decorators or a mixed positional-only and keyword-only signature.
- Positional JSON arrays work in both editors. Playground also accepts named JSON objects for simple signatures. JavaScript maps keys to positional arguments in declaration order. It cannot skip an optional argument before a provided one. Python passes the object as keywords. Omitted values keep their defaults. `null` is a supplied argument. Scripts can read the provided stdin through JavaScript `readLine()` or Python `input()`.
- Open **Inputs, limits and runtime** to duplicate an input case. Each of up to six cases per language has its own arguments, standard input and optional **Your expectation**. Only an exact JSON string, boolean, null or safe integer return can be compared. Scripts without a return, missing expectations, clipped previews and structured results remain unchecked. This is a local comparison with your own example. It does not judge correctness.
- Use **Save on this device** for a local copy. Drafts are separated by viewer and language. Reloading never starts the runner. Changing source, input, entry or language invalidates the cursor, sound and pins. Reviewed exercises keep their own playback and saved projects.
- Pin a binding to inspect its recorded writes. A pin stays with its invocation and becomes unavailable when that invocation ends. Select a waiting caller to inspect the suspended line. Step over and out use recorded exits and may be disabled near a trace boundary. Seek reads immutable cursor states without re-executing the program.
- JavaScript groups observations at statement and expression boundaries. Python closes the previous line when its frame resumes. Several operations on one line may appear as one change. Same-value assignments are not value changes. Async scheduling, generators, dynamic scope and custom proxies cannot be traced reliably. Returned Python closures can lose their original binding identity once the defining frame exits. Missing, truncated and opaque values are not proof of a write.
- Previews limit depth to five, visits to 80 and strings to 180 characters. Capture includes up to 16 local names or record fields and 60 sequence items subject to the byte budget. The [observed views and measurements](../../docs/observed-visuals.md) describe representation limits, fallbacks and benchmark commands.

Select a list of records such as `[{"key":"A","links":[{"to":"B","cost":0}]},{"key":"B","links":[]}]` and open **Map records to a graph** to select fields. IDs and costs are limited to four display characters, with at most 16 nodes and 32 edges. Loops, overlapping edges, duplicate IDs and incomplete mappings fall back to text. The text summary preserves direction. Undo removes the mapping without executing source again.

The [verification record](../../docs/guest-execution-verification.md) separates local results from unresolved release checks. The corpus covers ten reviewed fixtures per language in real browser workers, including intentionally incorrect functions. It checks editor contents, the reported output, cursor round-trip and frame teardown. These cases are available to developers and do not count as independently held-out examples for #260.

## Pip solver replay

Pip asks for a function and checks the displayed board and a second input in separate, disposable interpreters. Only the displayed input is recorded. The optional pip job mode uses the existing bounded observation stream for indexed reads from input rows or flood schedule entries. The highlight value contains a zero-based row and column. The source position indicates the active statement when known. A read does not prove that the solver accepted a neighbor. Copied data, native operations that bypass Python list hooks and reads after the observation cap may be absent. Instrumented rows are proxies in JavaScript and list subclasses in Python. Type-sensitive code may behave differently.

Playback shows reads before the returned path. Integer answers use a clearly labeled example path. The earlier draw and movement-command scores stay in their original storage and do not award solver progress. Disabled deployments allow editing and downloading an example without starting an interpreter.

## Public release gate

Deployment needs a separately controlled, credential-free site with verified parent and runner origins, no app cookies, storage or service workers, reviewed immutable assets, independent CSP verification and a tested kill switch. Check real devices, input parity, recovery, resource exhaustion and #260 before enabling any public entry point. Never proxy execution through the application origin. The local flag and localhost guard are intentionally insufficient for production deployment.

### Protocol 3

The worker identifies its language and version to the frame before the frame replies to the app. A stale worker or frame receives no job. Each request uses a fresh ID. Batch start plus event offset is the cursor. Source spans are one-based. Line zero means unavailable. Invocation and parent IDs, call site, binding IDs and run-scoped object references travel with bounded observations. The pure reducer shares unchanged values across cursors and distinguishes creation, assignment, mutation, deletion and incomplete evidence. No live object or executable code crosses into the renderer.

The app discards cancelled playback immediately. For a transferred job it waits for the frame to terminate the worker and reply, with forced teardown after 100 ms. Late batches cannot update the cursor. The browser may report worker disposal later.

- An empty iframe receives only the language in its fragment. **Prepare next run** starts it on demand, in parallel with a production configuration check. The interpreter announces its language and version after initialization. A prepared interpreter can accept exactly one validated request. Neither language reuses a VM, namespace or worker after a job.
- The frame permits 25 seconds for startup and five seconds for execution, including instrumentation. App watchdogs are 30 and six seconds respectively. The app drops an unused local frame after 75 seconds. Production frames also expire with the release check. Navigation, cancellation and failures discard the frame. A stale or wrong-language handshake never receives source.
- JavaScript uses QuickJS in WebAssembly, with a 32 MiB guest heap, 512 KiB stack limit and interrupt handler. Browser JavaScript string evaluation is disabled by worker CSP. The guest sees JSON arguments, a line reader and a bounded observation callback. The limits exclude the browser, parser and WASM implementation. Python runs in Pyodide with an empty JS global mapping. Its worker still needs dynamic evaluation. Only Pyodide linear memory is capped. Total worker memory and Python FFI containment remain unverified. Do not advertise either runtime as secure based on functional checks.
- Maximum lengths in UTF-16 code units are 32,768 for source, 8,192 for arguments, 4,096 for stdin and 80 for entry. Keep up to 256 observations, four per batch, under 32 KiB per batch, and 64 KiB of console events. Results and post-run arguments are bounded previews. Disable **Record steps** for execution without line instrumentation or replay. A successful unrecorded run can still show up to 2,000 UTF-16 code units of console previews or Python output.

### Release and rollback

1. Deploy the runner first. Verify the manifest and run the cross-browser checks below. Keep a language off until its P0 checks pass. Record the decision in #260. See the [staged beta gates](../../docs/guest-beta.md).
2. Only the exact production host with `VERCEL_ENV=production` can serve `/sandbox`. The app needs `DSTRUCT_SANDBOX=enabled` plus individual approval via `DSTRUCT_GUEST_JAVASCRIPT=enabled` or `DSTRUCT_GUEST_PYTHON=enabled`. Tracing and 3D each require explicit `DSTRUCT_SANDBOX_TRACE=enabled` and `DSTRUCT_SANDBOX_3D=enabled`. The public Home link uses deployment-time flags. Never put these switches on the static runner or in client preferences.
3. To roll back, remove the relevant setting, redeploy the app and check `/api/sandbox/availability` and the Home link. A fully disabled API returns 404. The client reads this small credential-free response while preparing a blank interpreter. The decision expires within 60 seconds. A warm run makes no configuration request. Existing jobs may finish within the execution budget. This is a product rollout switch, not a security boundary or remote revocation of downloaded files. To stop hosting, disable the static site too.

### Historical regression diagnostic

With ports 3113 and 4174 free and Playwright Chromium installed, run `node scripts/runner/matrix.mjs`. Use `--list` to print the frozen sample digest without execution. The script selects the first ordered solution and test for each public project with JSON-compatible arguments and both languages, then takes 50 projects sorted by the SHA-256 of their IDs. It runs both versions with recording off and on, in fresh browser workers. It reports counts and milliseconds without logging source, input, returned values or errors.

This deliberately freezes the previous JSON diagnostic, including its limitations. The numeric-looking string in case 25 becomes a number, case 9 lacks the external grid API, and case 35 lacks a tree argument. Keep these failures in the denominator. The sample is historical and visible to developers. Matching bounded previews against the same interpreter cannot certify correctness or replace held-out examples. Changed bindings count assignments and mutations identified by the same reducer as Playground. The diagnostic does not measure whether the learner saw an accurate visualization. Report truncated results, failures, missing changes and traces hitting the cap separately. Times exclude UI paint and playback.

## Separate Vercel project

Use the existing application project for dStruct. The execution site is a second static project owned by the same team. The project is `dstruct-runner` on Max Kayander’s existing Vercel Hobby team. Vercel provides TLS at `https://dstruct-runner.vercel.app`. No DNS change or additional plan was required. The runner consumes shared build and transfer allowances. Review actual usage before public activation. The Python assets alone are approximately 11 MiB before transport compression. This build does not require a function, database, domain transfer or paid add-on.

1. Import the same repository with **Root Directory** set to `scripts/runner`, **Framework** set to Other and access to source files outside the root directory enabled. Keep its environment empty, including team-shared credentials. Do not copy application environment settings. The nested `vercel.json` installs the locked workspace with lifecycle scripts off and emits only the static files in `dist`.
2. Keep the provider-managed HTTPS address on a separate `*.vercel.app` site, outside the app cookie domain. Disable analytics, toolbar injection, user uploads and middleware there. Preview login challenges and bypass headers are incompatible with this boundary. Do not put a bypass secret in the app. If a separate public test deployment cannot be provided, keep the lab local.
3. Build from the same commit with `pnpm runner:build`. In a clean checkout, run `node scripts/runner/check-deployment.mjs https://dstruct-runner.vercel.app` against the actual candidate. This compares the manifest, response digests, MIME types, cache directives and security headers without injecting credentials. Only the version-pinned data files are immutable. The small HTML entry stays uncached. Static scripts use revision query strings and a one-hour private browser cache. Worker revisions include their policy. Change their version path on any change to the runtime distribution.
4. Only `https://dstruct.pro` is allowed as a deployed parent in this build. A temporary test parent must be an exact HTTPS origin reviewed in both the build and frame policy. Never allow a wildcard or a query-supplied parent. The app entry remains behind deployment switches. Before integrating a deployment, verify worker bootstrap and WASM, clean storage, outbound restrictions, protocol rejection and cancellation across Chromium, WebKit and Firefox. Static hosting alone cannot reject an incoming Cookie header like the local HTTP server does. Confirm the site has no ambient credentials or credential-bearing services. Treat unexpected cookies, redirects or platform scripts as a release failure.
5. Keep the previous deployment URL and commit. Roll back by disabling the app entry, restoring the previous immutable Vercel deployment and rerunning checks. To rotate the address, verify the new deployment before changing an exact application allowlist. Revoke the old deployment afterward. For emergency shutdown remove access to the runner project and leave the app entry off. Reviewed playback remains independent.

The health check is read-only. It does not claim that public guest execution is safe. Record account ownership, cost review, deployment URLs, TLS and device evidence in #279 before opening that gate.

## Deployment evidence

The initial project build used commit `8114da93`. Rebuild and compare the candidate from a matching checkout. Branch previews are disabled for the runner. The app deployment and the runner are independent. Compare the deployed health manifest before changing the host allowlist or protocol. A production promotion requires reviewed changes to both the app and frame. No query parameter or client preference enables the production host.

The [paired developer audit](../../e2e/guest-readiness.md) adds 50 cases per language. Compare both observation modes and check the recorded source and values after moving the cursor. Keep this evidence separate from the independent holdout.

The client admission tests expect a disabled live availability response by default. For the execution-only JavaScript beta set DSTRUCT_EXPECT_JS_BETA=1. Add DSTRUCT_EXPECT_PYTHON_BETA=1 for the Python algorithm profile and DSTRUCT_EXPECT_TRACE=1 for recording. Set DSTRUCT_EXPECT_GRAPHICS=1 when 3D is enabled. To exercise public 3D and forced Canvas fallback run DSTRUCT_HOSTED_VISUALS=1 pnpm exec playwright test -c playwright.sandbox.config.ts sandbox-visuals.spec.ts --project=chromium. Unset the corresponding expectations when rehearsing rollback. Each then bundles the actual app supervisor for an empty browser document. Only the test browser sees simulated denied and single-language permissions. The deployed runner receives a fixed sum only when admission succeeds. Tests check the send callback and iframe disposal even on browsers without shared interrupts. A successful refusal does not establish support for execution.

The first hosted smoke ran the two trusted sums from a disposable browser context on the production app. See [#279](https://github.com/mkayander/dStruct/issues/279#issuecomment-8161931897) for test conditions and outstanding containment checks. For a repeatable smoke with clean browser profiles, use `DSTRUCT_HOSTED_SMOKE=1 pnpm exec playwright test -c scripts/runner/playwright.config.ts` with the three Playwright browsers installed. It tests the live gated parent and a synthetic isolated parent served in that browser only. Both use the deployed runner. Isolated cancellation must pass on all three engines. When the standalone shared buffer constructor is absent, an isolated WebKit frame may allocate one fixed shared WebAssembly page and use its first byte. Missing or copied backing cannot qualify. The test sends fixed, non-sensitive fixtures to the runner through an ephemeral frame. Keep the tests separate from authenticated app tests. No bypass tokens, session state or production user submissions are needed.

## Older JavaScript examples

Enable **dStruct helpers** under **Inputs, limits and runtime** for code using the legacy array helpers. This explicitly changes only the disposable JavaScript VM. It adds Queue and PriorityQueue from the existing pinned packages, aliases ArrayProxy to Array and captures setColor and setColorMap calls on arrays, strings and maps. A recorded setColor step focuses a supported numeric array index in 3D. Color arguments are shown as text. Arbitrary CSS, persistent styling, custom node wrappers and external problem APIs are unsupported. Plain JavaScript remains the default.

Run `node scripts/runner/matrix.mjs --helpers` to repeat the identical 50 JavaScript cases in this mode. Keep the original plain-mode figures alongside the compatibility results.

## Hosted Python algorithms

When Web Locks are available, the runner coordinates Python startup across tabs in the same storage partition. The lock covers asset loading and interpreter initialization only. Queue time counts toward the existing 25-second startup deadline. Storage denial falls back to independent starts. Each pinned asset gets one retry on HTTP 502, 503 or 504. User code is never replayed. The WASM payload can be released after module creation and the recording identity cache is cleared before final serialization. The 128 MiB limit applies to linear memory only.

Run `node scripts/runner/check-python.mjs` for concurrent starts, transient failures, restricted storage, cancellation and memory recovery across three engines.

Only the explicit loopback lab on 127.0.0.1:4174 retains general Python. Hosted Pyodide compiles a reviewed syntax tree with a closed set of builtins, direct container and string methods, functions, loops and comprehensions. Selected from-imports bind individual helpers from math, heapq, bisect and collections (deque, Counter, defaultdict) without exposing modules. Public aliases are supported. Function and variable annotations are deferred as text, so hints like list[int] need no runtime type import. A single plain class Solution with one public method and an unused self parameter is compiled as a stateless function. Common typing imports such as List and Optional are annotation-only. General classes, private names, arbitrary imports, reflection, general formatting methods, file and browser access are outside the profile. Use plain functions or select Solution.method.

The isolated worker installs the compiler before announcing algorithms-v1. The host rejects a missing or stale profile. Only the harness sees the observation bridge. Guest errors are shortened inside Python. Guest code has no filesystem or interop bindings. Browser overhead, loader assets and runtime internals still sit outside the WASM allocation limit. Re-review the capabilities on any interpreter, grammar, helper or profile change.

Run node scripts/runner/check-python.mjs for isolated Chromium, Firefox and WebKit checks on ephemeral loopback ports. These cover unsupported code, memory exhaustion, bounded errors, cooperative and native-work cancellation, retry and unrecorded execution. A cancellation response measures acknowledgement only. For rollback disable Python first and wait for previous leases and active jobs to drain before changing the runner.
