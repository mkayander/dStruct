import { defineConfig } from "@playwright/test";

// Explicit loopback diagnostic. The filename does not match preview or critical suites.
export default defineConfig({
  testDir: ".",
  testMatch: "guest-readiness.audit.ts",
  timeout: 100_000,
  retries: 0,
  workers: 1,
  maxFailures: 0,
  use: {
    browserName: "chromium",
    baseURL: "http://localhost:3113",
    viewport: { width: 1400, height: 940 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
    storageState: { cookies: [], origins: [] },
  },
});
