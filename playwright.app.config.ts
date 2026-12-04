import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env["CI"]);

/**
 * End-to-end tests of the whole app against a real sign-in server (FRONTEND_TECH_STACK.md §8.2,
 * "Verification"): the production image behind Caddy, with its headers, beside GoTrue and a mail sink.
 * Start the stack first (`e2e/auth-server/compose.yaml`); `pnpm test:app` runs these.
 */
export default defineConfig({
  testDir: "./e2e/app",
  // Accounts are made fresh per test, so tests do not share state and may run side by side.
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : 4,
  timeout: 60_000,
  // Each step goes through the real sign-in server, which checks the captcha with Cloudflare and sends
  // mail: under a full parallel run that can take longer than Playwright's default 5 s.
  expect: { timeout: 15_000 },
  reporter: isCI
    ? [["github"], ["html", { open: "never", outputFolder: "playwright-report-app" }]]
    : "list",
  use: {
    baseURL: "http://localhost:8080",
    trace: "retain-on-failure",
  },
  // Chromium, Firefox and WebKit: WebKit coverage is required (CLAUDE.md §9). The interaction budgets
  // (§8.1 C) are their own project, run alone (`--project=performance --workers=1`): a time measured
  // while other tests share the machine says nothing about the app.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /performance\.spec\.ts/,
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testIgnore: /performance\.spec\.ts/,
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: /performance\.spec\.ts/ },
    {
      name: "performance",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /performance\.spec\.ts/,
    },
  ],
});
