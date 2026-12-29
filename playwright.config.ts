import { defineConfig, devices } from "@playwright/test";

const port = 4173;
const isCI = Boolean(process.env["CI"]);

export default defineConfig({
  testDir: "./e2e",
  // The whole app against a real sign-in server runs on its own (playwright.app.config.ts), and the
  // conversation engine against a real backend on its own too (playwright.backend.config.ts), and the
  // marketing site and the staff's admin against their own images (playwright.site.config.ts,
  // playwright.admin.config.ts). Written from e2e/, or a checkout inside a folder called "app" has none.
  testIgnore: ["e2e/admin/**", "e2e/app/**", "e2e/backend/**", "e2e/site/**"],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
  },
  // Chromium, Firefox and WebKit: WebKit coverage is required (CLAUDE.md §9).
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  // Tests run against a production build, not the dev server. `design-preview` mode keeps the design
  // previews (src/preview) in that build so they can be tested; it changes nothing else (vite.config.ts).
  webServer: {
    command: `pnpm build --mode design-preview && pnpm preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
    // A build needs its public configuration (.env.example). The playground's tests reach no server;
    // these point at the local stack of `e2e/auth-server`, with Cloudflare's Turnstile test key.
    env: {
      // The API the playground's connected specimens call (e2e/session.ts): this server's own origin,
      // where the tests' stand-in routes answer it, or a real eulen-backend when tests run against one.
      VITE_API_URL: process.env["E2E_API_ORIGIN"] ?? `http://127.0.0.1:${port}`,
      VITE_AUTH_URL: "http://localhost:9999",
      VITE_STORAGE_URL: "http://127.0.0.1:7070",
      VITE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      VITE_ENVIRONMENT: "test",
    },
  },
});
