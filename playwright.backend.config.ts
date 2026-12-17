import { defineConfig, devices } from "@playwright/test";

const port = 4180;
const isCI = Boolean(process.env["CI"]);

/**
 * The conversation engine against a real eulen-backend (CLAUDE.md §9, "Real backend";
 * FRONTEND_TECH_STACK.md §3.13): eulen-backend's API and turn worker, Postgres, Redis and GoTrue, with
 * a scripted model provider as the one double (`e2e/backend-stack`). Start the stack first
 * (`node e2e/backend-stack/up.mjs`); `pnpm test:backend` runs these.
 *
 * The page is a design-preview build, where the engine's test driver exists (`/preview/engine`),
 * pointed at the stack's API and sign-in server.
 */
export default defineConfig({
  testDir: "./e2e/backend",
  // Each test makes its own account and thread, but every turn shares one scripted provider and one
  // turn worker, whose pace the stop and resume tests depend on: they run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: 0,
  timeout: 90_000,
  // On CI the run ends itself before the workflow's step limit (40 minutes, real-backend.yml), so a
  // run that goes long still writes its report, with the traces of the tests that finished, for the
  // upload that follows; cut off by the runner, it wrote none (run 50159821770, WebKit). The suite takes
  // 17 to 25 minutes there.
  globalTimeout: isCI ? 37 * 60_000 : 0,
  expect: { timeout: 30_000 },
  reporter: isCI
    ? [["github"], ["html", { open: "never", outputFolder: "playwright-report-backend" }]]
    : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
  },
  // Chromium, Firefox and WebKit: each browser's fetch reads the streams (CLAUDE.md §9).
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: [
    {
      // The network between the page and the API, which the tests cut (e2e/backend/api-link.mjs).
      command: "node e2e/backend/api-link.mjs",
      url: "http://127.0.0.1:8001/__e2e/health",
      reuseExistingServer: !isCI,
      timeout: 10_000,
    },
    {
      command: `pnpm build --mode design-preview && pnpm preview --host 127.0.0.1 --port ${port} --strictPort`,
      url: `http://127.0.0.1:${port}/preview/engine`,
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: {
        // The API, through the link the tests cut.
        VITE_API_URL: "http://127.0.0.1:8001",
        VITE_AUTH_URL: "http://localhost:9999",
        // The stack's object storage (`e2e/backend-stack/compose.yaml`, `storage`).
        VITE_STORAGE_URL: "http://127.0.0.1:7070",
        // Cloudflare's documented Turnstile test key; nothing on the driver's page asks for one.
        VITE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
        VITE_ENVIRONMENT: "test",
      },
    },
  ],
});
