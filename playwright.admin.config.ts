import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env["CI"]);

/**
 * The admin's production image (`admin/Dockerfile`), as served: its screens, policy, headers and what it
 * says when the console does not answer, in every engine. Start the image first, on port 8082, with no
 * console behind it (`docker run --rm -p 8082:8080 -e CONSOLE_URL=http://127.0.0.1:9 eulen-admin`);
 * `pnpm test:admin` runs these. The console's answers are given in the browser (`e2e/admin/answers.ts`);
 * the admin with the real console and API is `e2e/backend/admin.spec.ts`.
 */
export default defineConfig({
  testDir: "./e2e/admin",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [["github"], ["html", { open: "never", outputFolder: "playwright-report-admin" }]]
    : "list",
  use: { baseURL: "http://localhost:8082", trace: "retain-on-failure", locale: "en-US" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
