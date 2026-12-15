import { MotionGlobalConfig } from "motion";
import { useSyncExternalStore } from "react";
import { reduceMotionSetting, subscribeMotionPreference } from "./preference";

/**
 * Whether motion is reduced: by the device setting, or by Eulen's own "Reduce motion" setting, which
 * `applyReducedMotion` writes to `<html data-reduce-motion>` (09-motion.md §5, D10). Either one is
 * enough; neither can undo the other. It follows both live.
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

/**
 * Brings every animation running in the document to its end state at once (§5: "animations already
 * running settle to their end state"). CSS transitions and animations, and the Web Animations Motion
 * drives, all finish where they were going. A loop has no end state: its reduced form in CSS stops it.
 */
export function settleRunningAnimations(): void {
  if (typeof document.getAnimations !== "function") return;
  for (const animation of document.getAnimations()) {
    if (animation.playState === "finished" || animation.playState === "idle") continue;
    if (animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY) continue;
    try {
      animation.finish();
    } catch {
      // An animation that cannot finish (cancelled while settling) is left to its reduced form.
    }
  }
}

/**
 * Call once, before the app renders. It keeps `<html data-reduce-motion>` equal to the setting, so
 * every component's reduced form applies under it as under the media query, and configures Motion to
 * skip its animations whenever either asks for reduced motion. When motion becomes reduced, by either,
 * the animations already running settle. Components never read the setting themselves.
 */
export function applyReducedMotion(): () => void {
  const root = document.documentElement;
  let reduced = false;

  const update = () => {
    const next = prefersReducedMotion();
    MotionGlobalConfig.skipAnimations = next;
    if (next && !reduced) settleRunningAnimations();
    reduced = next;
  };
  const write = () => {
    root.toggleAttribute(ATTRIBUTE, reduceMotionSetting());
    update();
  };

  write();
  const query = media();
  query?.addEventListener("change", update);
  const unsubscribe = subscribeMotionPreference(write);
  return () => {
    query?.removeEventListener("change", update);
    unsubscribe();
    root.removeAttribute(ATTRIBUTE);
    MotionGlobalConfig.skipAnimations = false;
  };
}
