import { type RefObject, useLayoutEffect, useState } from "react";

/**
 * Whether one line of text is cut short by its box (`text-overflow: ellipsis`), followed as the box
 * changes size. Measured before paint and whenever `key` changes (the text, or the element being
 * drawn again), so a tooltip that shows the whole text is ready before the first hover or focus
 * reaches it.
 */
export function useTextCut(ref: RefObject<HTMLElement | null>, key: unknown): boolean {
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      setCut(false);
      return undefined;
    }
    const measure = () => setCut(element.scrollWidth > element.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // `key` is not read: it is here to measure again when the text or its element changes, which a
    // ref object does not report.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ref, key]);
  return cut;
}
