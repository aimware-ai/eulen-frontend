import { useState } from "react";

/**
 * A choice about how the workspace is laid out, kept on this device as the appearance is
 * (FRONTEND_TECH_STACK.md §2.3, "Appearance and contrast"): it is about the screen in front of the
 * student, not the account. Storage that is unavailable or holds something else gives the default, and a
 * choice that cannot be stored still holds for the visit.
 */
export function useDeviceChoice<V extends string>(
  key: string,
  choices: readonly V[],
  fallback: V,
): [V, (next: V) => void] {
  const [value, setValue] = useState<V>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return choices.find((choice) => choice === stored) ?? fallback;
    } catch {
      return fallback;
    }
  });
  const choose = (next: V) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, next);
    } catch {
      // Private browsing or a full store: the choice holds for this visit.
    }
  };
  return [value, choose];
}

export const PAGE_WIDTHS = ["fit", "standard", "full"] as const;
export type PageWidth = (typeof PAGE_WIDTHS)[number];
export const PAGE_WIDTH_KEY = "eulen.writer.pageWidth";

export const OUTLINE_CHOICES = ["open", "closed"] as const;
export const OUTLINE_KEY = "eulen.writer.outline";

/** Whether a deck's list of slides is open beside the slide. */
export const SLIDES_LIST_KEY = "eulen.writer.slides";

/** Read, and never written, by a kind with no panel at the inline start (a spreadsheet). */
export const NO_START_KEY = "eulen.writer.start";
