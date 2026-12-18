import { expect, test, type Page } from "@playwright/test";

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
  test(`${path} is in ${lang}, ${dir}, and runs under the enforced policy`, async ({ page }) => {
    const errors = await watch(page);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
    // The language and direction are in the pre-rendered HTML, before any script runs.
    const html = (await response?.text()) ?? "";
    expect(html).toContain(`<html lang="${lang}" dir="${dir}">`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    // The router has hydrated: it removes its hand-off object once it has, and only then.
    await page.waitForFunction(() => !("$_TSR" in window));
    expect(await page.evaluate(() => window.siteViolations)).toEqual([]);
    expect(errors).toEqual([]);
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
