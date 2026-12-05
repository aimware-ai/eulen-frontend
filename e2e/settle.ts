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
 *
 * **Every wait is bounded.** WebKit on a loaded CI runner was seen never to finish one of these waits
 * (`forms.spec.ts`, the radio's highlight, main's run 47528134175), holding the test until its 30 s
 * timeout on both attempts. The frames are waited for at most `FRAME_LIMIT_MS`, and each animation at
 * most for what remains of it plus `ANIMATION_MARGIN_MS`. A wait that runs out ends quietly: settling
 * prepares what is measured next, and a measure that must see the element at rest retries until it
 * does (`expect(…).toPass()`, `expect.poll`) rather than trusting this to have waited.
 */
const FRAME_LIMIT_MS = 250;
const ANIMATION_MARGIN_MS = 500;

export async function settle(root: Locator | readonly Locator[]): Promise<void> {
  const roots: readonly Locator[] = "evaluate" in root ? [root] : root;
  const [first] = roots;
  if (!first) return;
  await first.evaluate(
    (_node, limit) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, limit);
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
    FRAME_LIMIT_MS,
  );
  await Promise.all(
    roots.map((element) =>
      element.evaluate(
        (node, margin) =>
          Promise.all(
            node
              .getAnimations({ subtree: true })
              .map((animation) => ({
                animation,
                end: animation.effect?.getComputedTiming().endTime,
              }))
              .filter(({ end }) => end !== Infinity)
              .map(({ animation, end }) => {
                const remaining = Math.max(
                  0,
                  Number(end ?? 0) - Number(animation.currentTime ?? 0),
                );
                return Promise.race([
                  animation.finished.then(
                    () => undefined,
                    () => undefined,
                  ),
                  new Promise<void>((resolve) => {
                    setTimeout(resolve, remaining + margin);
                  }),
                ]);
              }),
          ),
        ANIMATION_MARGIN_MS,
      ),
    ),
  );
}
