/**
 * Performance suite (milestone 12, SPEC 8 "interactive within 2 seconds", SPEC 10 budgets).
 *
 * Runs against a PRODUCTION server, never the dev server: `npm run perf` builds, starts
 * `next start -p 3100`, runs this suite and Lighthouse, and stops the server
 * (scripts/perf.ts). To run the suite alone against a server you started yourself:
 *
 *   PLAYWRIGHT_BASE_URL=http://localhost:3100 npx playwright test -c tests/perf/playwright.config.ts
 *
 * One worker and no retries: the editor timing test throttles the CPU, so parallel tests would
 * disturb each other, and a retry would hide a regression.
 */
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: "list",
  use: {
    baseURL,
    trace: "off",
    ...devices["Desktop Chrome"],
  },
  projects: [{ name: "chromium" }],
});
