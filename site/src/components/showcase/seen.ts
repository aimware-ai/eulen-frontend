import { type RefObject, useEffect } from "react";

/**
 * Marks each of `selector`'s elements inside `root` as seen (`data-seen`) the first time it is well in
 * view, so a showcase plays its one live detail once (docs/design/40-site-moments.md §3). `data-live` on
 * the root says the page will animate them: without it, or with motion reduced, every detail is shown as
 * it ends, including before the page's script has run.
 */
export function useSeenOnce(
  root: RefObject<HTMLElement | null>,
  selector: string,
  reduced: boolean,
): void {
  useEffect(() => {
    const section = root.current;
    if (section === null || reduced) return undefined;
    section.setAttribute("data-live", "");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-seen", "");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.45 },
    );
    for (const item of section.querySelectorAll(selector)) observer.observe(item);
    return () => {
      observer.disconnect();
      section.removeAttribute("data-live");
    };
  }, [root, selector, reduced]);
}
