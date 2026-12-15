import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { z } from "../src/lib/api/zod";

/**
 * The app's first screen, from the build these tests use (no sign-in server needed): the home address
 * sends someone signed out to sign-in, in the language the browser prefers. The whole app, against a
 * real sign-in server, is tested in e2e/app.
 */
test.describe("app shell", () => {
  test("loads the production build without errors and opens sign-in", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.goto("/");

    await expect(page).toHaveURL(/\/sign-in\?next=%2F$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Eulen" })).toBeVisible();
    await expect(page).toHaveTitle("Eulen");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    expect(errors).toEqual([]);
  });

  test("links the tab, home-screen and app icons, and serves each one", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    const links = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
    expect(links).toEqual([
      "/favicon.ico",
      "/favicon.svg",
      "/apple-touch-icon.png",
      "/manifest.webmanifest",
    ]);
    const manifest = await request.get("/manifest.webmanifest");
    const { icons } = z
      .object({ icons: z.array(z.object({ src: z.string() })) })
      .parse(await manifest.json());
    for (const path of [...links, ...icons.map((icon) => icon.src)]) {
      const response = await request.get(path!);
      expect(response.status(), path!).toBe(200);
      // Not the app's page, which the server sends for an address it has no file for.
      expect(response.headers()["content-type"], path!).not.toContain("text/html");
    }
  });

  test("has no WCAG 2.2 AA violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
