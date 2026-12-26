import { useEffect, useState, useSyncExternalStore } from "react";
import type { Pose } from "../../../../src/components/eulen-character/states";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { EyeRig } from "./rig";

/**
 * Whether the visitor has paused what moves by itself on the page (WCAG 2.2.2): the blinking, the caret and
 * the like. What they do themselves, scrolling and pressing, still answers. Kept for the visit only.
 */
let paused = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setPaused(next: boolean) {
  paused = next;
  for (const listener of listeners) listener();
}

export function usePaused(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => paused,
    () => false,
  );
}

/** A pair of eyes for a scene to direct, following the visitor's motion settings. */
export function useEyes(pose?: Partial<Pose>): EyeRig {
  const [rig] = useState(() => new EyeRig(pose));
  const reduced = useReducedMotion();
  const still = usePaused();
  useEffect(() => {
    rig.setMotion(reduced, still);
  }, [rig, reduced, still]);
  return rig;
}
