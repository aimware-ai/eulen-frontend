import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";

declare global {
  interface Window {
    siteViolations: string[];
  }
}

/**
 * The marketing site's production image (`site/Dockerfile`): each language's page in its own language
 * and direction, running under the enforced Content Security Policy with no violation, and the
 * server's addresses, redirects and headers (FRONTEND_TECH_STACK.md §3.2, §8.2, §8.3).
 */

// A browser outside the Middle East unless a test says otherwise: a first visit at the front door is
// otherwise moved to Arabic (site/src/first-visit.ts), whatever the machine running the tests is set to.
test.use({ timezoneId: "UTC", locale: "en-US" });

/**
 * Records every page error, and every policy violation in `window.siteViolations`, from the first byte of
 * the page. Returns the errors.
 */
async function watch(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addInitScript(() => {
    window.siteViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.siteViolations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  return errors;
}

for (const { path, lang, dir } of [
  { path: "/", lang: "en", dir: "ltr" },
  { path: "/ar", lang: "ar", dir: "rtl" },
]) {
  test(`${path} is in ${lang}, ${dir}, and runs under the enforced policy`, async ({
    page,
    browserName,
  }) => {
    const errors = await watch(page);
    await guardFirefoxAriaReflection(page, browserName);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
    // The language, the direction and the site's one appearance, light, are in the pre-rendered HTML,
    // before any script runs.
    const html = (await response?.text()) ?? "";
    expect(html).toContain(`<html lang="${lang}" dir="${dir}" data-appearance="light">`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    // The router has hydrated: it removes its hand-off object once it has, and only then.
    await page.waitForFunction(() => !("$_TSR" in window));
    expect(await page.evaluate(() => window.siteViolations)).toEqual([]);
    expect(errors).toEqual([]);
    expect(await wcagViolations(page)).toEqual([]);
  });
}

test("an address that names no language is no page", async ({ request }) => {
  for (const path of ["/en", "/fr", "/ar/x", "/missing"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(404);
    expect(response.headers()["cache-control"], path).toBe("no-store");
  }
});

test("a trailing slash leads to the page's one address", async ({ request }) => {
  const response = await request.get("/ar/", { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers()["location"]).toBe("/ar");
});

test("www leads to the bare domain, keeping the address", async ({ request }) => {
  const response = await request.get("/ar?x=1", {
    headers: { host: "www.eulen.ai" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(301);
  expect(response.headers()["location"]).toBe("https://eulen.ai/ar?x=1");
});

test("pages are revalidated, hashed files kept, and every response has the security headers", async ({
  page,
  request,
}) => {
  const document = await request.get("/");
  expect(document.headers()["cache-control"]).toBe("no-cache");
  for (const name of [
    "strict-transport-security",
    "referrer-policy",
    "x-content-type-options",
    "permissions-policy",
    "cross-origin-opener-policy",
  ])
    expect(document.headers()[name], name).toBeTruthy();
  expect(document.headers()["server"]).toBeUndefined();

  const assets: string[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.startsWith("/assets/")) assets.push(response.url());
  });
  await page.goto("/");
  await page.waitForFunction(() => !("$_TSR" in window));
  expect(assets.length).toBeGreaterThan(0);
  for (const url of assets) {
    const asset = await request.get(url);
    expect(asset.headers()["cache-control"], url).toBe("public, max-age=31536000, immutable");
  }
});

test.describe("a first visit in the Middle East", () => {
  test.use({ timezoneId: "Asia/Riyadh", locale: "en-US" });

  test("opens the front door in Arabic, keeping the query, under the policy, and only once", async ({
    page,
  }) => {
    const errors = await watch(page);
    await page.goto("/?ref=mail");
    await expect(page).toHaveURL(/\/ar\?ref=mail$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await page.waitForFunction(() => !("$_TSR" in window));
    expect(await page.evaluate(() => window.siteViolations)).toEqual([]);
    expect(errors).toEqual([]);
    // Back at the front door, as after choosing English: the visitor is not moved again.
    await page.goto("/");
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
  // That no other address is moved is held by first-visit.test.ts, which runs this same script: while
  // `/` is the site's only English page, no page here could show it.
});

test.describe("a first visit elsewhere", () => {
  test.use({ timezoneId: "Europe/Paris", locale: "ar" });

  test("opens the front door in English, whatever the browser's language", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !("$_TSR" in window));
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
