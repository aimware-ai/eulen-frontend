import { cancelFrame, frame } from "motion";
import { type RefObject, useEffect, useState } from "react";

/**
 * Which of a list's items the visitor is at: the one nearest the middle of the screen, as it scrolls.
 * Reads in the frame's read step, and only while the list is on screen.
 */
export function useNearest(list: RefObject<HTMLElement | null>, selector: string): number {
  const [nearest, setNearest] = useState(0);
  useEffect(() => {
    const element = list.current;
    if (element === null) return undefined;
    const read = () => {
      const middle = window.innerHeight / 2;
      let best = 0;
      let least = Number.POSITIVE_INFINITY;
      element.querySelectorAll(selector).forEach((item, index) => {
        const box = item.getBoundingClientRect();
        const away = Math.abs((box.top + box.bottom) / 2 - middle);
        if (away < least) {
          least = away;
          best = index;
        }
      });
      setNearest(best);
    };
    const onScroll = () => frame.read(read);
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.some((entry) => entry.isIntersecting);
      window.removeEventListener("scroll", onScroll);
      if (seen) {
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelFrame(read);
    };
  }, [list, selector]);
  return nearest;
}

/** The middle of an element on the screen, for the eyes to look at. */
export function middleOf(element: Element | null | undefined): { x: number; y: number } | null {
  if (element === null || element === undefined) return null;
  const box = element.getBoundingClientRect();
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}
