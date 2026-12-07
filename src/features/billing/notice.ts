import { useSyncExternalStore } from "react";

/**
 * What a destination says once when the student comes back from a payment page without finishing
 * (21-plans-usage-billing-architecture.md §8.3): set by the return route, shown in place by the page it
 * lands on, and gone when that page dismisses it or the student moves on.
 */
export type ReturnNotice = "cancelled" | "cardNotSaved";

let current: ReturnNotice | null = null;
const listeners = new Set<() => void>();

export function setReturnNotice(notice: ReturnNotice | null): void {
  if (notice === current) return;
  current = notice;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReturnNotice(): ReturnNotice | null {
  return useSyncExternalStore(subscribe, () => current);
}

/**
 * The composer's block as it was when the student left to buy extra credits, with the credits they had
 * then, handed back once on return (§8.3): the block lived only in the composer's state, and the payment
 * page was a full page load away.
 */
export interface RestoredBlock {
  code: string;
  pool: "general" | "web_search" | null;
  resetAt: string | null;
  message: string;
  draftKey: string;
  /** The extra credits before leaving: the block lifts once the backend reports more. */
  overageCredits: string | null;
}

let restored: RestoredBlock | null = null;
let handedAt: number | null = null;

/**
 * How long a handed-over block is still handed over again: React may run a state initializer twice in
 * development, and both runs must see it. After this, it belongs to the composer that took it.
 */
const HAND_OVER_MS = 1000;

export function setRestoredBlock(block: RestoredBlock | null): void {
  restored = block;
  handedAt = null;
}

/** Hands the block to the composer it belongs to, once. */
export function takeRestoredBlock(
  draftKey: string,
  now: number = Date.now(),
): RestoredBlock | null {
  if (restored === null || restored.draftKey !== draftKey) return null;
  if (handedAt === null) handedAt = now;
  else if (now - handedAt > HAND_OVER_MS) {
    restored = null;
    handedAt = null;
    return null;
  }
  return restored;
}
