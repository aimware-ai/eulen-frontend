import { expect, test, type Page } from "@playwright/test";
import { DAY_IN_FORCE, LEGAL_DAYS, LEGAL_PATHS, versionPath } from "../../site/src/legal-days";
import { localePath, PAGES } from "../../site/src/locales";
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

const LANGUAGES = [
  { lang: "en", dir: "ltr" },
  { lang: "ar", dir: "rtl" },
] as const;

for (const { path, lang, dir } of LANGUAGES.flatMap((language) =>
  PAGES.map((page) => ({ path: localePath(language.lang, page), ...language })),
)) {
  test(`${path} is in ${lang}, ${dir}, and runs under the enforced policy`, async ({
    page,
    browserName,
  }) => {
    const errors = await watch(page);
    await guardFirefoxAriaReflection(page, browserName);
    // Every mark and word is in its place at once, so the scan reads the page as it stands.
    await page.emulateMedia({ reducedMotion: "reduce" });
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
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page).toHaveTitle(/Eulen/);
    // The other language's link leads to this same page in it.
    const other = lang === "en" ? "ar" : "en";
    const address = lang === "en" ? path : path.replace(/^\/ar/, "") || "/";
    await expect(page.locator(`link[rel="alternate"][hreflang="${other}"]`)).toHaveAttribute(
      "href",
      new URL(localePath(other, address), "https://eulen.ai").href,
    );
    await expect(page.locator(`a[href="${localePath(other, address)}"]`).first()).toBeAttached();
    expect(await wcagViolations(page)).toEqual([]);
  });
}

for (const { lang, dir } of LANGUAGES)
  for (const path of LEGAL_PATHS)
    for (const day of LEGAL_DAYS) {
      const address = localePath(lang, versionPath(path, day));
      test(`${address} stays readable, leads to the text in force and fits a small phone`, async ({
        page,
        browserName,
      }) => {
        const errors = await watch(page);
        await guardFirefoxAriaReflection(page, browserName);
        await page.setViewportSize({ width: 320, height: 700 });
        expect((await page.goto(address))?.status()).toBe(200);
        await page.waitForFunction(() => !("$_TSR" in window));
        await expect(page.locator("html")).toHaveAttribute("dir", dir);
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
        const inForce = page.locator(`.legal-version a[href="${localePath(lang, path)}"]`);
        await expect(inForce).toHaveCount(day === DAY_IN_FORCE ? 0 : 1);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(0);
        expect(await page.evaluate(() => window.siteViolations)).toEqual([]);
        expect(errors).toEqual([]);
        expect(await wcagViolations(page)).toEqual([]);
      });
    }

test("no page widens past a small phone's screen, in either language", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const { lang } of LANGUAGES)
    for (const path of PAGES) {
      const address = localePath(lang, path);
      await page.goto(address);
      const past = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(past, address).toBeLessThanOrEqual(0);
    }
});

test("an address with no page is a 404, the page that says so included", async ({ request }) => {
  for (const path of [
    "/en",
    "/fr",
    "/ar/x",
    "/missing",
    "/404",
    "/404.html",
    "/ar/404",
    "/terms/2026-01-01",
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(404);
    expect(response.headers()["cache-control"], path).toBe("no-store");
  }
});

for (const { path, lang, heading, home } of [
  { path: "/missing", lang: "en", heading: "There's no page at this address.", home: "/" },
  { path: "/a/b", lang: "en", heading: "There's no page at this address.", home: "/" },
  { path: "/ar/missing", lang: "ar", heading: "لا توجد صفحة على هذا العنوان.", home: "/ar" },
]) {
  test(`${path} says there is no page, in ${lang}, and leads on`, async ({ page, browserName }) => {
    const errors = await watch(page);
    await guardFirefoxAriaReflection(page, browserName);
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await page.waitForFunction(() => !("$_TSR" in window));
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page).toHaveTitle(`${heading.slice(0, -1)} | Eulen`);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("main").locator(`a[href="${home}"]`)).toBeVisible();
    expect(await page.evaluate(() => window.siteViolations)).toEqual([]);
    // The browser reports the 404 itself.
    expect(errors.filter((error) => !error.includes("404"))).toEqual([]);
    expect(await wcagViolations(page)).toEqual([]);
  });
}

test("the typefaces' licences are served with them", async ({ request }) => {
  for (const name of ["inter", "rubik", "newsreader", "streamdown"])
    expect((await request.get(`/third-party/${name}-LICENSE.txt`)).status(), name).toBe(200);
});

test("a page's file, a doubled slash and a backslash are not addresses of a page", async ({
  request,
  baseURL,
}) => {
  for (const path of [
    "/index.html",
    "/product/index.html",
    "/product/%69ndex.html",
    "/ar/index.html",
    "/ar//about",
    "//about",
    // A browser reads `/\\example.com` as another site's address: never a redirect to it.
    "/%5Cexample.com/",
    "/%5Cexample.com/?a=b",
  ])
    expect((await request.get(`${baseURL}${path}`, { maxRedirects: 0 })).status(), path).toBe(404);
});

test("a trailing slash keeps the query", async ({ request }) => {
  const response = await request.get("/product/?a=b&c=%2F", { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers()["location"]).toBe("/product?a=b&c=%2F");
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

test("Home's scenes wake as they are neared, already dressed and as tall as they were", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const scenes = page.locator("main > *");
  const heights = () =>
    scenes.evaluateAll((all) =>
      all
        // Memory gains what the visitor did, and Plans its prices.
        .filter((scene) => !scene.matches(".up-memory, .up-plans"))
        .map((scene) => Math.round(scene.getBoundingClientRect().height)),
    );
  await page.goto("/");
  await page.waitForFunction(() => !("$_TSR" in window));
  await page.evaluate(() => document.fonts.ready);
  const before = await heights();
  const late: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "stylesheet") late.push(request.url());
  });
  for (const scene of await scenes.all()) await scene.scrollIntoViewIfNeeded();
  // One of the last scenes answers, so its code has come.
  await page.locator(".up-memory-kept > button").click();
  await expect(page.locator(".up-memory-kept > button")).toHaveCount(0);
  // Styles that only came with a scene's code would restyle the page under the visitor (styles.ts).
  expect(late).toEqual([]);
  expect(await heights()).toEqual(before);
});

test("Home's playing scenes can be moved into by keyboard", async ({ page, browserName }) => {
  // WebKit's Tab passes over links, as Safari's does until it is told otherwise.
  test.skip(browserName === "webkit");
  await page.goto("/");
  const stage = page.locator(".up-research .up-run-stage");
  // Its code arrives as it is neared, and it is set back to its start as it is about to come into view.
  await page.locator(".up-think").scrollIntoViewIfNeeded();
  // React marks what it has taken over.
  await expect
    .poll(() =>
      stage.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__react"))),
    )
    .toBe(true);
  await stage.evaluate((element) => {
    window.scrollBy(0, element.getBoundingClientRect().top - window.innerHeight + 20);
  });
  await expect(stage).toHaveAttribute("inert");
  await page
    .locator(".up-think input:checked")
    .evaluate((radio: HTMLInputElement) => radio.focus({ preventScroll: true }));
  await page.keyboard.press("Tab");
  await expect(page.locator(".up-research :focus")).toHaveCount(1);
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

  test("leaves any other address where it is", async ({ page }) => {
    await page.goto("/pricing");
    await page.waitForFunction(() => !("$_TSR" in window));
    await expect(page).toHaveURL(/\/pricing$/);
  });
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
