# Local execution lab

This is an opt-in development and test fixture for #279. Leave public guest execution disabled. Use only your own non-sensitive examples in a clean browser profile. A browser worker is resource-limited by time and trace size here, with no hard memory quota. Observations from user code are untrusted and do not certify correctness.

1. With the locked dependencies installed, start `node scripts/runner/serve.mjs`.
2. Run `DSTRUCT_LOCAL_RUNNER=1 pnpm exec next dev -H 127.0.0.1 -p 3113` in another terminal. For production-mode checks use `pnpm build` then `DSTRUCT_LOCAL_RUNNER=1 pnpm exec next start -H 127.0.0.1 -p 3113`.
3. Visit `http://localhost:3113/sandbox-local`. The app and runner deliberately use distinct hosts. Keep both services bound to loopback. Run `PLAYWRIGHT_BASE_URL=http://localhost:3113 DSTRUCT_LOCAL_RUNNER=1 pnpm exec playwright test e2e/sandbox-local.spec.ts --project=chromium` with that configuration.

The app accepts exactly one ready handshake from the expected origin and window, transfers a private port, checks protocol, request ID, contiguous batches and lengths, then removes the frame. The runner serves an explicit list of static assets, refuses cookies and authorization headers, and permits framing by the local app alone. Only the bootstrap can fetch the pinned runtime. Each run uses a disposable worker whose response restricts connections and nested workers. The Python lockfile, standard library and WASM are provided in memory. Stop aborts the request. The frame terminates long executions, with an independent app deadline.

Use JSON positional arguments. JavaScript accepts script bodies and named top-level functions. Python accepts scripts, functions and public Solution methods. Tracing is best effort. JavaScript observes statement lists and simple bindings, Python uses sys.settrace. Inspection truncates deep or large graphs. Small dense numeric arrays can be viewed in 3D. Packages, module imports in JavaScript, async scheduling traces, accurate tracing of every language feature, and hard process isolation are outside this lab.

## Public release gate

Deployment needs a separately controlled, credential-free site with verified parent and runner origins, no app cookies, storage or service workers, reviewed immutable assets, independent CSP verification and a tested kill switch. Check real devices, input parity, recovery, resource exhaustion and #260 before enabling any public entry point. Never proxy execution through the application origin. The local flag and localhost guard are intentionally insufficient for production deployment.
