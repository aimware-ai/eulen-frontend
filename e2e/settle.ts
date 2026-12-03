/// <reference lib="dom" />
import type { Page } from "@playwright/test";

/**
 * Waits until nothing on the page is still moving, so what is measured is where it settles: every
 * finite animation and transition has ended (a popup or dialog growing in, a highlight gliding, bars
 * easing). Endless ones (a spinner, a shimmer) are left running.
 *
 * It first lets two frames pass: a popup's entrance starts as a transition from its starting style on
 * the frame after it opens, and until then `getAnimations()` is empty, so a measure taken at once can
 * land mid-entrance (a 44 px day read as 43.6 px, a dialog's button read before it has travelled in).
 */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });
}
