/// <reference lib="dom" />
import { expect, type Locator } from "@playwright/test";
import { ROOT_SCALE } from "../src/lib/layout/scale";

/**
 * The interface's one scale in the tests (docs/design/05-layout.md §1.1): the root's font size is
 * `ROOT_SCALE` of the browser's 16 px default, and the stylesheets write every length in `rem`. A
 * design size is stated here as the `rem` its stylesheet writes, so a test reads as the CSS does.
 */

/** A length the stylesheets write in `rem`, in CSS pixels at the default text size. */
export function rem(value: number): number {
  return value * 16 * ROOT_SCALE;
}

/**
 * Waits for a computed length to be this many `rem`. Compared as a number, not as the string
 * `getComputedStyle` writes: WebKit computes lengths in single precision (`15.299999px` for
 * 1.0625 rem), where Chromium and Firefox write `15.3px`.
 */
export async function expectRem(locator: Locator, property: string, value: number): Promise<void> {
  await expect
    .poll(() =>
      locator.evaluate(
        (element, name) => Number.parseFloat(getComputedStyle(element).getPropertyValue(name)),
        property,
      ),
    )
    .toBeCloseTo(rem(value), 2);
}
