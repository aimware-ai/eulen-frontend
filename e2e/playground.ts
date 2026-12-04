/// <reference lib="dom" />
import { expect, type Page } from "@playwright/test";

export interface PlaygroundOptions {
  /** The section to open at (`/preview#select`). Default: the top of the playground. */
  section?: string;
  /** How long the heading and the direction may take to appear. Default: `expect`'s timeout. */
  timeout?: number;
}

/** A wait's own timeout when one is given, and `expect`'s otherwise. */
function waitFor(timeout: number | undefined): { timeout?: number } {
  return timeout === undefined ? {} : { timeout };
}

/**
 * Waits for the web fonts the page has asked for so far. Text shows in a fallback font until they
 * arrive (`font-display: swap`) and wraps differently there, so a layout measured before then is not
 * where it rests.
 */
async function fontsLoaded(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/**
 * Turns the playground to Arabic, right to left, once its Arabic fonts have arrived. The fonts are
 * loaded when Arabic text first shows, so they are waited for after the switch.
 */
export async function switchToArabic(
  page: Page,
  { timeout }: Pick<PlaygroundOptions, "timeout"> = {},
): Promise<void> {
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl", waitFor(timeout));
  await fontsLoaded(page);
}

/**
 * Opens the design playground (src/preview) in a language, ready to measure: started, in that
 * language, with its fonts loaded.
 *
 * It goes straight to the playground and installs nothing before it: a test's own setup (an init
 * script, a route, a fixed clock) is made before calling it, and applies from the first load.
 */
export async function openPlayground(
  page: Page,
  language: "en" | "ar" = "en",
  { section, timeout }: PlaygroundOptions = {},
): Promise<void> {
  await page.goto(section === undefined ? "/preview" : `/preview#${section}`);
  // Waits by count, not `toBeVisible`: in Playwright's Firefox, a visibility check followed by axe's
  // geometry rules crashes the page (toast.spec.ts).
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1, waitFor(timeout));
  if (language === "ar") await switchToArabic(page, waitFor(timeout));
  else await fontsLoaded(page);
}
