import { useSyncExternalStore } from "react";

/**
 * Whether motion is reduced: by the device setting, or by Eulen's own "Reduce motion" setting, which
 * the app writes to `<html data-reduce-motion>` (09-motion.md §5, D10). It follows both live.
 */

const QUERY = "(prefers-reduced-motion: reduce)";
const ATTRIBUTE = "data-reduce-motion";

function media(): MediaQueryList | undefined {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(QUERY)
    : undefined;
}

export function prefersReducedMotion(): boolean {
  if (typeof document === "undefined") return true;
  return document.documentElement.hasAttribute(ATTRIBUTE) || (media()?.matches ?? false);
}

function subscribe(onChange: () => void): () => void {
  const query = media();
  query?.addEventListener("change", onChange);
  const observer =
    typeof MutationObserver === "undefined" ? undefined : new MutationObserver(onChange);
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE] });
  return () => {
    query?.removeEventListener("change", onChange);
    observer?.disconnect();
  };
}

/** True while motion is reduced. Without a document (no browser), motion is treated as reduced. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => true);
}
