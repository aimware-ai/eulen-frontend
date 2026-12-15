import { type RefObject, useLayoutEffect, useState, useSyncExternalStore } from "react";

/**
 * Whether a media query matches, followed live. Where `matchMedia` does not exist (a test environment,
 * a server), it reads `fallback`.
 */
export function useMediaQuery(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => undefined;
      }
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () =>
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia(query).matches
        : fallback,
    () => fallback,
  );
}

/**
 * The inline size an element has, in `rem`, followed as it changes; null until it is measured, or
 * where `ResizeObserver` does not exist. A page-level surface uses it to decide its layout from the
 * space it is given (05-layout.md §5): in the app that is the viewport, and in the design playground
 * the window it is shown in.
 */
export function useInlineSizeRem(ref: RefObject<HTMLElement | null>): number | null {
  const [size, setSize] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSize(entry.contentRect.width / rem);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
