import { useSyncExternalStore } from "react";

/**
 * Whether the workspace's rail is open or collapsed on this device (components/WorkspaceFrame.md,
 * "The rail, collapsed"). Kept in this browser, as the appearance is, so it is the same on the next
 * visit and after signing in again, and shared by its tabs. Open until the student says otherwise.
 */
export type RailChoice = "open" | "collapsed";

export const RAIL_KEY = "eulen.rail";

type Listener = () => void;

function read(): RailChoice {
  try {
    return window.localStorage.getItem(RAIL_KEY) === "collapsed" ? "collapsed" : "open";
  } catch {
    return "open";
  }
}

let choice: RailChoice = typeof window === "undefined" ? "open" : read();
const listeners = new Set<Listener>();

function tell(): void {
  for (const listener of listeners) listener();
}

export function railChoice(): RailChoice {
  return choice;
}

export function setRailChoice(next: RailChoice): void {
  choice = next;
  try {
    if (next === "open") window.localStorage.removeItem(RAIL_KEY);
    else window.localStorage.setItem(RAIL_KEY, next);
  } catch {
    // Not kept where storage is unavailable; the choice still holds for this page.
  }
  tell();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** This device's choice for the rail, re-rendering when it changes. */
export function useRailChoice(): RailChoice {
  return useSyncExternalStore(subscribe, railChoice, () => "open");
}

/** Another tab changed the choice, or this site's storage was cleared (`key` is then `null`). */
function onStorage(event: StorageEvent) {
  if (event.key !== RAIL_KEY && event.key !== null) return;
  const next = read();
  if (next === choice) return;
  choice = next;
  tell();
}

if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
