import { defineConfig } from "@playwright/test";

// These tests own both loopback servers. Never inherit preview headers, URLs,
// signed-in storage or a running dev server from the general e2e config.
const baseURL = "http://127.0.0.1:3113";
const catalog = process.env.PLAYGROUND_CACHE_FIXTURE === "true";
process.env.PLAYWRIGHT_BASE_URL = baseURL;

if (!catalog) {
  // Always exercise the outage path, even if a developer has a working DB.
  process.env.DATABASE_URL = "postgresql://fixture@127.0.0.1:1/dstruct_test";
  process.env.PLAYGROUND_OUTAGE = "true";
  process.env.DSTRUCT_CHECK_HOME_BUDGET = "1";
  process.env.DSTRUCT_LOCAL_RUNNER = "1";
}

export default defineConfig({
  testDir: "./e2e",
  testMatch: catalog
    ? ["playground-cache.spec.ts"]
    : [
        "playground-outage.spec.ts",
        "home-budget.spec.ts",
        "home-webgl-nav.spec.ts",
        "live-structures.spec.ts",
        "editor-resume.spec.ts",
        "studio.spec.ts",
        "studio-recovery.spec.ts",
        "graph-player.spec.ts",
        "guided-replay.spec.ts",
        "consent.critical.ts",
        "sandbox-local.spec.ts",
        "sandbox-preparation.spec.ts",
        "sandbox-pip.spec.ts",
        "sandbox-flood.spec.ts",
        "sandbox-isolation.spec.ts",
        "sandbox-cases.spec.ts",
        "sandbox-depth.spec.ts",
        "sandbox-checkpoints.spec.ts",
        "sandbox-privacy.spec.ts",
        "sandbox-sound.spec.ts",
        "sandbox-monaco.spec.ts",
        "sandbox-parity.spec.ts",
        "sandbox-corpus.spec.ts",
        "sandbox-playground.spec.ts",
        "sandbox-visuals.spec.ts",
        "runner.critical.ts",
      ],
  forbidOnly: true,
  workers: 1,
  retries: 0,
  timeout: 60000,
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
    serviceWorkers: "block",
    storageState: { cookies: [], origins: [] },
  },
  webServer: [
    {
      command: "pnpm exec next start -H 127.0.0.1 -p 3113",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 90000,
    },
    ...(catalog
      ? []
      : [
          {
            command: "node scripts/runner/serve.mjs",
            url: "http://127.0.0.1:4174/",
            reuseExistingServer: false,
          },
        ]),
  ],
});
