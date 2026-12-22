/// <reference lib="dom" />
import { expect, type Page } from "@playwright/test";

export interface PlaygroundOptions {
  /** The section to open at (`/preview#select`). Default: the top of the playground. */
  section?: string;
  /**
   * How long the heading and the direction may take to appear. Default: 20 s for the heading
   * (`playgroundShown`), `expect`'s timeout for the direction.
   */
  timeout?: number;
}

/**
 * How long the playground may take to appear. Every component is on one page, and on CI's WebKit
 * runners its first render outgrew `expect`'s 5 s once the chat components joined it (2026-12-05).
 */
const PLAYGROUND_LOAD_MS = 20_000;

/**
 * Waits for the playground to be on the page: its one top-level heading. By count, not `toBeVisible`:
 * in Playwright's Firefox, a visibility check followed by axe's geometry rules crashes the page
 * (toast.spec.ts).
 */
export async function playgroundShown(page: Page, timeout = PLAYGROUND_LOAD_MS): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1, { timeout });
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
 * loaded when Arabic text first shows, so they are waited for after the switch. Switching redraws every
 * component on the page, which costs what a load does, so it has a load's time by default (CI's WebKit
 * missed `expect`'s 5 s on PR #64, run 47907650403).
 */
export async function switchToArabic(
  page: Page,
  { timeout }: Pick<PlaygroundOptions, "timeout"> = {},
): Promise<void> {
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl", {
    timeout: timeout ?? PLAYGROUND_LOAD_MS,
  });
  await fontsLoaded(page);
}

/**
 * Opens the design playground (src/preview) in a language, ready to measure: started, in that
 * language, with its fonts loaded. Arabic is opened in (`?lang=ar`), not switched to: a switch redraws
 * every component after the load, and on CI's WebKit the two together outgrew the load's 20 s (PR #137,
 * 2026-12-22). `switchToArabic` stays for a test of the switch itself.
 *
 * It goes straight to the playground and installs nothing before it: a test's own setup (an init
 * script, a route, a fixed clock) is made before calling it, and applies from the first load.
 */
export async function openPlayground(
  page: Page,
  language: "en" | "ar" = "en",
  { section, timeout }: PlaygroundOptions = {},
): Promise<void> {
  const query = language === "ar" ? "?lang=ar" : "";
  await page.goto(section === undefined ? `/preview${query}` : `/preview${query}#${section}`);
  await playgroundShown(page, timeout);
  if (language === "ar") {
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl", waitFor(timeout));
  }
  await fontsLoaded(page);
}
