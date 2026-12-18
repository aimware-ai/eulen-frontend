import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env["CI"]);

/**
 * The marketing site's production image (`site/Dockerfile`), as served: its pages, headers and
 * addresses, in every engine. Start the image first, on port 8081
 * (`docker run --rm -p 8081:8080 eulen-site`); `pnpm test:site` runs these.
 */
export default defineConfig({
  testDir: "./e2e/site",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [["github"], ["html", { open: "never", outputFolder: "playwright-report-site" }]]
    : "list",
  use: { baseURL: "http://localhost:8081", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
