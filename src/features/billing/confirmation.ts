import { useSyncExternalStore } from "react";

/**
 * What the purchase follower knows right now, for the places that show it: the plan page's banner and
 * the composer's block (21-plans-usage-billing-architecture.md §9.3). Written only by the follower.
 */
export type ConfirmationState =
  /** The fast phase: reading every few seconds. */
  | "confirming"
  /** The patient phase, after the first minute. */
  | "slow"
  /** Stopped after ten minutes without the backend showing the purchase. */
  | "unconfirmed"
  /** Offline: reading waits for the connection. */
  | "offline"
  /** Three reads in a row failed while online; reading continues. */
  | "failing"
  /** A read was refused for a reason another read won't change; `reference` names the response. */
  | "failed";

export interface Confirmation {
  state: ConfirmationState;
  /** The purchase's reference: its idempotency key, or a failed read's correlation ID. */
  reference: string;
  /** A read started by Check again is under way. */
  checking: boolean;
}

let current: Confirmation | null = null;
let checkAgain: (() => void) | null = null;
const listeners = new Set<() => void>();

export function setConfirmation(next: Confirmation | null): void {
  if (
    next === current ||
    (next !== null &&
      current !== null &&
      next.state === current.state &&
      next.reference === current.reference &&
      next.checking === current.checking)
  ) {
    return;
  }
  current = next;
  for (const listener of listeners) listener();
}

/** The follower hands over how to read again now; the page's Check again calls it. */
export function setCheckAgain(handler: (() => void) | null): void {
  checkAgain = handler;
}

export function requestCheckAgain(): void {
  checkAgain?.();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useConfirmation(): Confirmation | null {
  return useSyncExternalStore(subscribe, () => current);
}
