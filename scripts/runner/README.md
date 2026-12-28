# Local execution lab

This is an opt-in development and test fixture for #279. Leave public guest execution disabled. Use only your own non-sensitive examples in a clean browser profile. A browser worker is resource-limited by time and trace size here, with no hard memory quota. Observations from user code are untrusted and do not certify correctness.

1. With the locked dependencies installed, start `node scripts/runner/serve.mjs`.
2. Run `DSTRUCT_LOCAL_RUNNER=1 pnpm exec next dev -H 127.0.0.1 -p 3113` in another terminal. For production-mode checks use `pnpm build` then `DSTRUCT_LOCAL_RUNNER=1 pnpm exec next start -H 127.0.0.1 -p 3113`.
3. Visit `http://localhost:3113/sandbox-local`. The app and runner deliberately use distinct hosts. Keep both services bound to loopback. Run `PLAYWRIGHT_BASE_URL=http://localhost:3113 DSTRUCT_LOCAL_RUNNER=1 pnpm exec playwright test e2e/sandbox-local.spec.ts e2e/sandbox-corpus.spec.ts --project=chromium` with that configuration.

The app accepts exactly one ready handshake from the expected origin and window, transfers a private port, checks protocol, request ID, contiguous batches and lengths, then removes the frame. The runner serves an explicit list of static assets, refuses cookies and authorization headers, and permits framing by the local app alone. Only the bootstrap can fetch the pinned runtime. Each run uses a disposable worker whose response restricts connections and nested workers. The Python lockfile, standard library and WASM are provided in memory. Stop aborts the request. The frame terminates long executions, with an independent app deadline.

Use JSON positional arguments. JavaScript accepts script bodies and named top-level functions. Python accepts scripts, functions and public Solution methods. Tracing is best effort. JavaScript observes statement lists and simple bindings, Python uses sys.settrace. Inspection truncates deep or large graphs. Small dense numeric arrays can be viewed in 3D. Packages, module imports in JavaScript, async scheduling traces, accurate tracing of every language feature, and hard process isolation are outside this lab.

## Inspector limits

Select a recorded local to pin its name and displayed scope. A missing value stays unavailable until that name and scope appear again. Scope labels still cannot disambiguate recursion or two shadowed bindings in one function. This is a local, in-memory view. Changing source, input or language clears the selection. Aliases resolve only inside a single captured observation.

Select a list of records such as `[{"key":"A","links":[{"to":"B","cost":0}]},{"key":"B","links":[]}]` and open **Map records to a graph** to select fields. IDs and costs are limited to four display characters, with at most 16 nodes and 32 edges. Loops, overlapping edges, duplicate IDs and incomplete mappings fall back to text. The text summary preserves direction. Undo removes the mapping without executing source again.

The corpus covers ten reviewed fixtures per language in real browser workers, including intentionally incorrect functions. It checks editor contents, the reported output, cursor round-trip and frame teardown. These cases are available to developers and do not count as independently held-out examples for #260.

## Public release gate

Deployment needs a separately controlled, credential-free site with verified parent and runner origins, no app cookies, storage or service workers, reviewed immutable assets, independent CSP verification and a tested kill switch. Check real devices, input parity, recovery, resource exhaustion and #260 before enabling any public entry point. Never proxy execution through the application origin. The local flag and localhost guard are intentionally insufficient for production deployment.

## Separate Vercel project

Use the existing application project for dStruct. The execution site is a second static project owned by the same team. The project is `dstruct-runner` on Max Kayander’s existing Vercel Hobby team. Vercel provides TLS at `https://dstruct-runner.vercel.app`. No DNS change or additional plan was required. The runner consumes shared build and transfer allowances. Review actual usage before public activation. The Python assets alone are approximately 11 MiB before transport compression. This build does not require a function, database, domain transfer or paid add-on.

1. Import the same repository with **Root Directory** set to `scripts/runner`, **Framework** set to Other and access to source files outside the root directory enabled. Keep its environment empty, including team-shared credentials. Do not copy application environment settings. The nested `vercel.json` installs the locked workspace with lifecycle scripts off and emits only the static files in `dist`.
2. Keep the provider-managed HTTPS address on a separate `*.vercel.app` site, outside the app cookie domain. Disable analytics, toolbar injection, user uploads and middleware there. Preview login challenges and bypass headers are incompatible with this boundary. Do not put a bypass secret in the app. If a separate public test deployment cannot be provided, keep the lab local.
3. Build from the same commit with `pnpm runner:build`. In a clean checkout, run `node scripts/runner/check-deployment.mjs https://dstruct-runner.vercel.app` against the actual candidate. This compares the manifest, response digests, MIME types and security headers without injecting credentials. Verify cache behavior separately. Only the version-pinned data files are immutable. Change their version path on any change to the runtime distribution.
4. Only `https://dstruct.pro` is allowed as a deployed parent in this build. A temporary test parent must be an exact HTTPS origin reviewed in both the build and frame policy. Never allow a wildcard or a query-supplied parent. The app still has no public entry point. Before integrating a deployment, verify worker bootstrap and WASM, clean storage, outbound restrictions, protocol rejection and cancellation across Chromium, WebKit and Firefox. Static hosting alone cannot reject an incoming Cookie header like the local HTTP server does. Confirm the site has no ambient credentials or credential-bearing services. Treat unexpected cookies, redirects or platform scripts as a release failure.
5. Keep the previous deployment URL and commit. Roll back by disabling the app entry, restoring the previous immutable Vercel deployment and rerunning checks. To rotate the address, verify the new deployment before changing an exact application allowlist. Revoke the old deployment afterward. For emergency shutdown remove access to the runner project and leave the app entry off. Reviewed playback remains independent.

The health check is read-only. It does not claim that public guest execution is safe. Record account ownership, cost review, deployment URLs, TLS and device evidence in #279 before opening that gate.

## Deployment evidence

The initial project build used commit `8114da93`. Rebuild and compare the candidate from a matching checkout. Branch previews are disabled for the runner. The app deployment and the runner are independent. Compare the deployed health manifest before changing the host allowlist or protocol. A production promotion requires reviewed changes to both the app and frame. No query parameter or client preference enables the production host.

The first hosted smoke ran the two trusted sums from a disposable browser context on the production app. See [#279](https://github.com/mkayander/dStruct/issues/279#issuecomment-8161931897) for test conditions and outstanding containment checks. For a repeatable smoke with clean browser profiles, use `DSTRUCT_HOSTED_SMOKE=1 pnpm exec playwright test -c scripts/runner/playwright.config.ts` with the three Playwright browsers installed. It sends fixed, non-sensitive fixtures to the runner through an ephemeral frame. Keep the tests separate from authenticated app tests. No bypass tokens, session state or production user submissions are needed.
