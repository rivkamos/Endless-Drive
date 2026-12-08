import { defineConfig } from "@playwright/test";

// Set E2E_BASE_URL to run the suite against a deployed site (no local server).
const remote = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: remote ?? "http://localhost:3100" },
  webServer: remote
    ? undefined
    : {
        command: "npx next dev -p 3100",
        url: "http://localhost:3100",
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
      },
});
