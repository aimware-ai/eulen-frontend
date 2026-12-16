import { type RefObject, useLayoutEffect } from "react";

/** Body text's size in px: `--type-body-size` (in rem, in the page's language) at the root's size. */
function bodySize(): number {
  const root = getComputedStyle(document.documentElement);
  return (
    Number.parseFloat(root.getPropertyValue("--type-body-size")) * Number.parseFloat(root.fontSize)
  );
}

/**
 * Holds a heading on one line (components/StateMessage.md): at its own size where the line fits its
 * column, and scaled down to exactly the column's width where it does not, so it never wraps. It never
 * goes under body text (`--type-body-size`), so a reader's larger text is still honoured (WCAG 1.4.4,
 * 1.4.10): past that floor, at very large text in a narrow column, the line may wrap instead of
 * shrinking further or being cut. Measured before paint, and again when the column changes width, the
 * reader's text size changes, or the fonts load (the brand face is wider or narrower than its fallback).
 */
export function useOneLine(heading: RefObject<HTMLElement | null>, active: boolean, text: string) {
  useLayoutEffect(() => {
    const node = heading.current;
    const column = node?.parentElement;
    if (!active || text === "" || !node || !column) return undefined;

    const fit = () => {
      node.style.removeProperty("--one-line-size");
      node.removeAttribute("data-wraps");
      const room = column.clientWidth;
      const natural = node.scrollWidth;
      if (room <= 0 || natural <= room) return;
      const size = Number.parseFloat(getComputedStyle(node).fontSize);
      const floor = bodySize();
      // A hair under the exact ratio, so rounding never leaves the last letter a pixel outside.
      const fitted = Math.floor(((size * room) / natural) * 100) / 100 - 0.25;
      if (Number.isFinite(floor) && fitted < floor) {
        node.style.setProperty("--one-line-size", `${floor}px`);
        node.setAttribute("data-wraps", "");
        return;
      }
      node.style.setProperty("--one-line-size", `${fitted}px`);
    };

    fit();
    // The column's width, and the heading's height, which follows the reader's text size (its leading
    // is in rem) while the column's width does not.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(column);
    observer?.observe(node);
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    fonts?.addEventListener("loadingdone", fit);
    void fonts?.ready.then(fit);
    return () => {
      observer?.disconnect();
      fonts?.removeEventListener("loadingdone", fit);
      node.style.removeProperty("--one-line-size");
      node.removeAttribute("data-wraps");
    };
  }, [heading, active, text]);
}
