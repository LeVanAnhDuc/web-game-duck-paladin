import { defineConfig, devices } from "@playwright/test";

const PORT = 5410;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `pnpm dev --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: "desktop",
      testIgnore: /mobile/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } },
    },
    {
      name: "mobile",
      testMatch: /mobile/,
      // Pixel 7 held sideways: the game is landscape-only
      use: { ...devices["Pixel 7"], viewport: { width: 915, height: 412 }, screen: { width: 915, height: 412 } },
    },
  ],
});
