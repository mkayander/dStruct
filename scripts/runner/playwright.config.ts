import { defineConfig } from "@playwright/test";

// No shared global setup, signed-in app state, preview credentials or server.
export default defineConfig({
  testDir: ".",
  testMatch: "hosted-check.ts",
  workers: 1,
  timeout: 100000,
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  use: { serviceWorkers: "block", storageState: { cookies: [], origins: [] } },
});
