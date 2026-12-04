/// <reference lib="dom" />
import type { Locator } from "@playwright/test";

/**
 * Waits until nothing under the given root (or roots) is still moving, so what is measured there is
 * where it comes to rest: every finite animation and transition on the root and its descendants has
 * ended (a popup or dialog growing in, a highlight gliding, bars easing). Endless ones (a spinner) are
 * left running.
 *
 * Pass the element under test, or the surface that moves it. Only its own subtree is waited on, so an
 * unrelated animation elsewhere on the page (a chip's brief shimmer, up to 4.8 s) never delays the
 * test. A popup or dialog is rendered outside the page's sections, so pass it as a root of its own
 * (or pass several roots).
 *
 * It first lets two frames pass: a popup's entrance starts as a transition from its starting style on
 * the frame after it opens, and until then no animation exists to wait for, so a measure taken at once
 * can land mid-entrance (a 44 px day read as 43.6 px, a dialog's button read before it has travelled
 * in).
 */
export async function settle(root: Locator | readonly Locator[]): Promise<void> {
  const roots: readonly Locator[] = "evaluate" in root ? [root] : root;
  const [first] = roots;
  if (!first) return;
  await first.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await Promise.all(
    roots.map((element) =>
      element.evaluate((node) =>
        Promise.all(
          node
            .getAnimations({ subtree: true })
            .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
            .map((animation) => animation.finished.catch(() => undefined)),
        ),
      ),
    ),
  );
}
