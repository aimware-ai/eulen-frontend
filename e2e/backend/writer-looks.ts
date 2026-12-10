/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { wcagViolations } from "../axe";
import { API, type Session } from "./backend";

/**
 * The Writer's visual matrix (32-writer.md §13, §14; the `visual-qa` matrix of `CLAUDE.md` §9), shared
 * by the document's (`writer-visual.spec.ts`) and the spreadsheet's and slides' views
 * (`writer-sheets-slides-visual.spec.ts`): the looks, how a page is put in one, and how a view is
 * scanned and attached as evidence.
 */

export interface Look {
  name: string;
  language: "en" | "ar";
  appearance: "light" | "dark";
  contrast?: "more";
  width: number;
  /** Text at twice its size (WCAG 1.4.4), as the browser's text zoom does. */
  bigText?: boolean;
  forcedColors?: boolean;
  /** The device asks for reduced motion (`prefers-reduced-motion: reduce`). */
  reducedMotion?: boolean;
}

export const LOOKS: readonly Look[] = [
  { name: "en-light-1440", language: "en", appearance: "light", width: 1440 },
  { name: "ar-light-1440", language: "ar", appearance: "light", width: 1440 },
  { name: "en-dark-1440", language: "en", appearance: "dark", width: 1440 },
  { name: "ar-dark-390", language: "ar", appearance: "dark", width: 390 },
  { name: "en-more-1024", language: "en", appearance: "light", contrast: "more", width: 1024 },
  { name: "ar-big-320", language: "ar", appearance: "light", width: 320, bigText: true },
  { name: "en-forced-1024", language: "en", appearance: "light", width: 1024, forcedColors: true },
  {
    name: "ar-reduced-390",
    language: "ar",
    appearance: "light",
    width: 390,
    reducedMotion: true,
  },
];

export async function setLanguage(session: Session, language: "en" | "ar") {
  const response = await fetch(`${API}/v1/me/preferences`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({ preferred_language: language }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
}

export async function look(page: Page, session: Session, at: Look) {
  await page.setViewportSize({ width: at.width, height: 900 });
  await page.emulateMedia({
    ...(at.forcedColors === true ? { forcedColors: "active" as const } : {}),
    ...(at.reducedMotion === true ? { reducedMotion: "reduce" as const } : {}),
  });
  await page.addInitScript(
    ({ raw, appearance, contrast }) => {
      window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
      window.localStorage.setItem("eulen.appearance", appearance);
      window.localStorage.setItem("eulen.contrast", contrast);
    },
    { raw: session.raw, appearance: at.appearance, contrast: at.contrast ?? "standard" },
  );
}

export async function shoot(page: Page, name: string, bigText: boolean, forced = false) {
  if (bigText) {
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  }
  await page.waitForTimeout(400);
  const path = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true });
  await test.info().attach(name, { path, contentType: "image/png" });
  // Text at 200% still reflows: nothing scrolls sideways at 320 px (WCAG 1.4.10).
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(1);
  // In forced colors the browser paints the system's colors, and axe reads the author's (a primary
  // button's light text on its ink, against the white the system put behind it): contrast is the
  // system's there, checked in the screenshot; every other look scans it.
  expect(await wcagViolations(page, forced ? ["color-contrast"] : []), name).toEqual([]);
}
