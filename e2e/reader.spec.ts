/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";

/**
 * The reader's viewer (components/Reader.md, 35-reader.md), alone on `/preview/reader` with the test files
 * (e2e/fixtures/reader), against a design-preview build in Chromium, Firefox and WebKit, under the
 * production content policy on the page and on PDF.js's worker, the two responses a policy binds:
 * a cited sentence found and highlighted, an area when it is not found, paging, Find, Contents, the
 * selection's actions, links, scans, damaged and protected files, Arabic, and accessibility.
 */

function productionPolicy(): string {
  const snippet = readFileSync("server/generated/csp.caddy", "utf8");
  const policy = /header \{\$CSP_HEADER:Content-Security-Policy\} "([^"]+)"/.exec(snippet)?.[1];
  if (policy === undefined) throw new Error("server/generated/csp.caddy holds no policy");
  return policy;
}

declare global {
  interface Window {
    readerViolations: string[];
  }
}

/** The design-preview build's origin (playwright.config.ts). */
const ORIGIN = "http://127.0.0.1:4173";

/** Opens the reader with `query`, every same-origin response under the production policy. */
async function openReader(page: Page, query: string): Promise<void> {
  const policy = productionPolicy();
  await page.route("**/*", async (route) => {
    // A policy binds the page that receives it and each worker its own response starts (PDF.js's):
    // those responses carry it; every other file is served as it is.
    const request = route.request();
    const governs = request.resourceType() === "document" || /pdf\.worker/.test(request.url());
    if (new URL(request.url()).origin !== ORIGIN || !governs) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "content-security-policy": policy },
    });
  });
  await page.addInitScript(() => {
    window.readerViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.readerViolations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  await page.goto(`/preview/reader?${query}`);
}

const pages = (page: Page) => page.locator(".eulen-reader-pages");
const pageField = (page: Page) => page.getByRole("textbox", { name: /Page number|رقم الصفحة/ });

async function noViolations(page: Page): Promise<void> {
  expect(await page.evaluate(() => window.readerViolations)).toEqual([]);
}

// WebKit and Firefox draw PDF pages more slowly on a shared machine.
test.beforeEach(({ browserName }) => {
  if (browserName !== "chromium") test.setTimeout(test.info().timeout * 2);
});

test("opens at a cited sentence and highlights exactly it, under the production policy", async ({
  page,
}) => {
  await openReader(page, "cite=sentence");
  await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole("status").filter({ hasText: "The cited passage is highlighted on page 3." }),
  ).toBeAttached();
  await expect(pageField(page)).toHaveValue("3");
  // The highlight covers the sentence's own words in the text layer, once it is built.
  await expect(page.locator(".textLayer span").filter({ hasText: "Carnot" }).first()).toBeAttached({
    timeout: 10_000,
  });
  const sentence = await page.evaluate(() => {
    const marks = [...document.querySelectorAll(".eulen-reader-passage")].map((mark) =>
      mark.getBoundingClientRect(),
    );
    const spans = [...document.querySelectorAll(".textLayer span")].filter((span) => {
      const box = span.getBoundingClientRect();
      return marks.some(
        (mark) =>
          box.top + box.height / 2 > mark.top &&
          box.top + box.height / 2 < mark.bottom &&
          box.left < mark.right &&
          box.right > mark.left,
      );
    });
    return spans.map((span) => span.textContent).join(" ");
  });
  expect(sentence.replaceAll(/\s+/g, "")).toContain("Carnotengine");
  await noViolations(page);
});

test("marks the passage's area when its words are not on the page, and says so", async ({
  page,
}) => {
  await openReader(page, "cite=area");
  await expect(page.locator(".eulen-reader-passage")).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByRole("status").filter({ hasText: "marked on page 3" })).toBeAttached();
});

test("moves by page, by number in either digit system, and through a long file without drawing all of it", async ({
  page,
}) => {
  await openReader(page, "file=long&page=40");
  // Opens at the page asked for, not at the top.
  await expect(pageField(page)).toHaveValue("40", { timeout: 20_000 });
  await pageField(page).fill("1");
  await pageField(page).press("Enter");
  await expect(pageField(page)).toHaveValue("1", { timeout: 10_000 });
  await expect(page.getByText("of 240")).toBeVisible();
  // Two presses while the first is still scrolling go two pages on.
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(pageField(page)).toHaveValue("3");
  await pageField(page).fill("٢٠٠");
  await pageField(page).press("Enter");
  await expect(pageField(page)).toHaveValue("200", { timeout: 10_000 });
  await expect(page.locator(".textLayer").filter({ hasText: "Page 200" }).first()).toBeAttached({
    timeout: 10_000,
  });
  expect(await page.locator(".eulen-reader-page").count()).toBeLessThan(12);
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(pageField(page)).toHaveValue("199");
});

test("finds in the file with Ctrl+F, moves through matches, and closes with Escape", async ({
  page,
}) => {
  await openReader(page, "");
  await expect(pageField(page)).toHaveValue("1", { timeout: 20_000 });
  await pages(page).focus();
  await page.keyboard.press("ControlOrMeta+f");
  const field = page.getByRole("searchbox", { name: "Find in this file" });
  await expect(field).toBeFocused();
  await field.fill("reservoir");
  await expect(page.locator(".eulen-reader-find-status")).toHaveText(/^1 of \d+$/, {
    timeout: 15_000,
  });
  await expect(page.locator('.eulen-reader-match[data-current=""]').first()).toBeVisible();
  // Enter that only ends a word in an input method stays on this match, in Safari's form too.
  for (const composing of [{ isComposing: true }, { keyCode: 229 }]) {
    await field.dispatchEvent("keydown", { key: "Enter", bubbles: true, ...composing });
  }
  await expect(page.locator(".eulen-reader-find-status")).toHaveText(/^1 of \d+$/);
  await field.press("Enter");
  await expect(page.locator(".eulen-reader-find-status")).toHaveText(/^2 of \d+$/);
  await field.fill("nothing like this anywhere");
  await expect(page.locator(".eulen-reader-find-status")).toHaveText("No matches");
  await field.press("Escape");
  await expect(field).toBeHidden();
  await expect(pages(page)).toBeFocused();
  await expect(page.locator(".eulen-reader-match")).toHaveCount(0);
});

test("says a scan has no text to search", async ({ page }) => {
  await openReader(page, "file=scan");
  await expect(page.locator(".eulen-reader-page canvas").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Find in this file" }).click();
  await expect(page.getByText("This file has no text to search. It may be a scan.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("searchbox", { name: "Find in this file" })).toBeDisabled();
});

test("follows the file's contents, and opens its links only in a new tab that cannot reach back", async ({
  page,
}) => {
  await openReader(page, "");
  await page.getByRole("button", { name: "Contents" }).click({ timeout: 20_000 });
  const contents = page.getByRole("dialog", { name: "Contents" });
  await contents.getByRole("button", { name: /Heat engines/ }).click();
  await expect(contents).toBeHidden();
  await expect(pageField(page)).toHaveValue("3", { timeout: 10_000 });

  await pageField(page).fill("1");
  await pageField(page).press("Enter");
  const link = page.locator(".annotationLayer a[href^='https://example.org']");
  await expect(link).toHaveAttribute("target", "_blank", { timeout: 15_000 });
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  // Named by where it leads, since the anchor PDF.js draws over the words is empty.
  await expect(link).toHaveAccessibleName(
    "https://example.org/thermodynamics (opens in a new tab)",
  );
});

test("asks about a selected passage, with its page", async ({ page }) => {
  await openReader(page, "cite=sentence");
  await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 20_000 });
  const span = page.locator(".textLayer span").filter({ hasText: "Heat engines" }).first();
  await span.selectText();
  await page.getByRole("button", { name: "Ask about this" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("reader-asked")).toHaveText(/^3: .*Heat engines/);
});

test("saves a selected passage to the Library, once", async ({ page }) => {
  await openReader(page, "cite=sentence");
  await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 20_000 });
  await page.locator(".textLayer span").filter({ hasText: "Heat engines" }).first().selectText();
  await page.getByRole("button", { name: "Save to Library" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("reader-asked")).toHaveText(/^saved 3: .*Heat engines/);
  const saved = page.getByRole("button", { name: "Saved" });
  await expect(saved).toBeVisible();
  await expect(saved).toHaveAttribute("aria-disabled", "true");
});

test("makes a card or asks a ready question from a selection, and keeps copying under More", async ({
  page,
  context,
  browserName,
}) => {
  // Only Chromium lets a test read the clipboard back.
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await openReader(page, "cite=sentence");
  await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 20_000 });
  const span = page.locator(".textLayer span").filter({ hasText: "Heat engines" }).first();
  await span.selectText();
  await page.getByRole("button", { name: "Make a card" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("reader-asked")).toHaveText(/^card 3: .*Heat engines/);

  await span.selectText();
  await page.getByRole("button", { name: "More for the selected text" }).click();
  await expect(page.getByRole("menuitem", { name: "Copy with citation" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("menuitem", { name: "Explain it simply" }).click();
  await expect(page.getByTestId("reader-asked")).toHaveText(/^3: .*Heat engines/);

  await span.selectText();
  await page.getByRole("button", { name: "More for the selected text" }).click();
  await page.getByRole("menuitem", { name: "Copy with citation" }).click();
  // Allowed or refused by the browser, copying is always answered.
  await expect(page.getByText(/^(Copied with its citation|Couldn’t copy\.)/).first()).toBeVisible();
  if (browserName === "chromium") {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/Heat engines.*3/s);
  }
  // Wherever the selection went, focus is on something that is still there.
  await expect(
    page.locator(".eulen-reader-pages:focus, .eulen-reader-selection button:focus"),
  ).toHaveCount(1);
});

test("offers a quiz on each section of the file's contents, over that section's pages", async ({
  page,
}) => {
  await openReader(page, "");
  await page.getByRole("button", { name: "Contents" }).click({ timeout: 20_000 });
  const contents = page.getByRole("dialog", { name: "Contents" });
  await expect(contents.getByRole("link", { name: /Quiz me on .*Heat engines/ })).toHaveAttribute(
    "href",
    /pages=3-\d+$/,
  );
  expect(await wcagViolations(page)).toEqual([]);
});

test("says when a file is damaged or needs a password", async ({ page }) => {
  await openReader(page, "file=damaged");
  await expect(page.getByTestId("reader-failure")).toHaveText("damaged", { timeout: 20_000 });
  await page.goto("/preview/reader?file=protected");
  await expect(page.getByTestId("reader-failure")).toHaveText("password", { timeout: 20_000 });
});

test("in Arabic: the chrome mirrors, the page does not, and the interface's numbers are Arabic-Indic", async ({
  page,
}) => {
  await openReader(page, "file=arabic&lang=ar");
  await expect(pageField(page)).toHaveValue("١", { timeout: 20_000 });
  await expect(page.getByText("من ٣")).toBeVisible();
  expect(await pages(page).getAttribute("dir")).toBe("ltr");
  const [title, find] = await Promise.all([
    page.locator(".eulen-reader-title").boundingBox(),
    page.getByRole("button", { name: "البحث في هذا الملف" }).boundingBox(),
  ]);
  expect((title?.x ?? 0) > (find?.x ?? 0)).toBe(true);
  // An Arabic word is found in an Arabic file whose text is in logical order (35-reader.md §10).
  await page.getByRole("button", { name: "البحث في هذا الملف" }).click();
  await page.getByRole("searchbox", { name: "البحث في هذا الملف" }).fill("الديناميكا");
  await expect(page.locator(".eulen-reader-find-status")).toHaveText(/^١ من [٢-٩]$/, {
    timeout: 15_000,
  });
});

test("has no WCAG violation, in both languages and beside a conversation", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  for (const query of ["cite=sentence", "cite=sentence&lang=ar", "cite=sentence&mode=panel"]) {
    await openReader(page, query);
    await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 20_000 });
    expect(await wcagViolations(page)).toEqual([]);
  }
});
