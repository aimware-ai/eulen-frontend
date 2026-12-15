import { type RefObject, useLayoutEffect, useState } from "react";

export interface Overflow {
  /** The content is wider than the element. */
  inline: boolean;
  /** The content is taller than the element. */
  block: boolean;
}

const NONE: Overflow = { inline: false, block: false };

/**
 * Whether an element's content overflows it, followed as either changes size. A scrolling element uses
 * it to take a tab stop only while there is something to scroll (WCAG 2.1.1), and to mark its edges.
 *
 * With `content`, the content is that one element's layout box (a table in its scroll area), so a
 * control's hit area reaching a pixel or two past the last row does not count as something to scroll.
 * Without it, the element's scroll size is used.
 */
export function useOverflow(
  ref: RefObject<HTMLElement | null>,
  content?: RefObject<HTMLElement | null>,
): Overflow {
  const [overflow, setOverflow] = useState<Overflow>(NONE);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const inner = content?.current ?? null;
    const measure = () => {
      const width = inner ? inner.offsetWidth : element.scrollWidth;
      const height = inner ? inner.offsetHeight : element.scrollHeight;
      const inline = width > element.clientWidth + 1;
      const block = height > element.clientHeight + 1;
      setOverflow((previous) =>
        previous.inline === inline && previous.block === block ? previous : { inline, block },
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of inner ? [inner] : element.children) observer.observe(child);
    measure();
    return () => observer.disconnect();
  }, [ref, content]);
  return overflow;
}
