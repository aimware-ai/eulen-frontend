import { type ReactNode, useEffect, useState } from "react";
import { appLink } from "../../app-links";
import type { SiteLocale } from "../../locales";

/**
 * What the way in that follows the visitor gives way to: the scenes' own ways in, and a part that waits for
 * something from the visitor where it would be in the way on any screen: over the words, or over Eulen.
 */
export const START = 'a[data-start], [data-asking="wide"]';
/** The parts of scenes that wait for something from the visitor, or that it would lie over on a small screen. */
export const ASKING = "[data-asking]";

/** The page's one main action, wherever a scene leads to it. */
export function StartFree({
  locale,
  className,
  children,
}: {
  locale: SiteLocale;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      className={className === undefined ? "up-button" : `up-button ${className}`}
      href={appLink("/sign-up", locale)}
      data-start=""
    >
      {children}
    </a>
  );
}

/** Whether any of the page's elements that match is on screen; the way in that follows the visitor heeds it. */
export function useSeen(selector: string): boolean {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setSeen(visible.size > 0);
    });
    document.querySelectorAll(selector).forEach((link) => observer.observe(link));
    return () => observer.disconnect();
  }, [selector]);
  return seen;
}
