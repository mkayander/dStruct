import { defineConfig } from "@playwright/test";

// These tests own both loopback servers. Never inherit preview headers, URLs,
// signed-in storage or a running dev server from the general e2e config.
process.env.DSTRUCT_LOCAL_RUNNER = "1";
process.env.DSTRUCT_CHECK_HOME_BUDGET = "1";
const baseURL = "http://127.0.0.1:3113";

export default defineConfig({
  testDir: "./e2e",
  testMatch: [
    "home-budget.spec.ts",
    "home-webgl-nav.spec.ts",
    "live-structures.spec.ts",
    "studio.spec.ts",
    "studio-recovery.spec.ts",
    "graph-player.spec.ts",
    "guided-replay.spec.ts",
    "consent.critical.ts",
    "sandbox-local.spec.ts",
    "sandbox-corpus.spec.ts",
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
    {
      command: "node scripts/runner/serve.mjs",
      url: "http://127.0.0.1:4174/",
      reuseExistingServer: false,
    },
  ],
});
