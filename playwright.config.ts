import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

// Tests use the service key (from .env.local) to verify and clean up enquiries.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PORT = Number(process.env.PORT ?? 3000);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "on-first-retry", screenshot: "only-on-failure" },
  projects: [
    // Primary target: a mid/low-end Android phone.
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testIgnore: /admin\.spec\.ts/,
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /admin\.spec\.ts/,
    },
    // Admin tests change shared catalog data (prices, new products), so they run
    // after the public tests instead of alongside them.
    {
      name: "admin-mobile",
      use: { ...devices["Pixel 7"] },
      testMatch: /admin\.spec\.ts/,
      dependencies: ["mobile", "desktop"],
      // Multi-step flows (save → poll public page → restore).
      timeout: 60_000,
    },
    {
      name: "admin-desktop",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /admin\.spec\.ts/,
      dependencies: ["mobile", "desktop"],
      // Multi-step flows (save → poll public page → restore).
      timeout: 60_000,
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        // Run against the production build: `pnpm build` first.
        command: `pnpm start --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        // Tests submit many enquiries from one IP; lift the 5/hour limit for tests only.
        env: {
          ...process.env,
          ENQUIRY_RATE_LIMIT: "1000",
          // Never email the real shop owner from automated test enquiries.
          RESEND_API_KEY: "",
        } as Record<string, string>,
      },
});
