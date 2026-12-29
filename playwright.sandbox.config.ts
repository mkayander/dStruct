import { defineConfig } from "@playwright/test";

// These suites run against an explicitly started pair of loopback servers.
// No application storage, sign-in or preview credentials are inherited.
process.env.DSTRUCT_LOCAL_RUNNER = "1";
export default defineConfig({
  testDir: "./e2e",
  testMatch: ["sandbox-*.spec.ts", "runner.critical.ts"],
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  use: {
    baseURL: "http://localhost:3113",
    serviceWorkers: "block",
    storageState: { cookies: [], origins: [] },
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
