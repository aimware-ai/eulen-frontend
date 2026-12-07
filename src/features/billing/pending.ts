import { useSyncExternalStore } from "react";
import { z } from "../../lib/api/zod";
import { logger } from "../../lib/log/log";

/**
 * The pending purchase (21-plans-usage-billing-architecture.md §8.1): what this tab left for a payment
 * page to do, written just before leaving and read when the student comes back. Kept in the tab's
 * session storage, which survives the same-tab trip to another origin and back, and ends with the tab:
 * a purchase is followed by the tab that started it. It holds nothing secret and is never sent anywhere.
 */

const KEY = "eulen.billing.pending";

/** A record older than this is dropped unread: a payment page the backend opened does not outlive a day. */
export const PENDING_LIFETIME_MS = 24 * 60 * 60 * 1000;

const log = logger("billing", "pending");

const kindSchema = z.enum(["subscription", "overage", "fallback_card", "portal"]);
export type PurchaseKind = z.output<typeof kindSchema>;

const outcomeSchema = z.enum(["completed", "cancelled", "portal"]);
export type ReturnOutcome = z.output<typeof outcomeSchema>;

/** What is compared against on return (§9.3): the plan, the account's billing facts, the credits. */
const baselineSchema = z.object({
  tier: z.string(),
  heldTier: z.string(),
  status: z.string(),
  periodEnd: z.string().nullable(),
  endsAtPeriodEnd: z.boolean().nullable(),
  institution: z.string().nullable(),
  overageCredits: z.string().nullable(),
});
export type Baseline = z.output<typeof baselineSchema>;

/**
 * The block the composer showed when extra credits were bought. It lived only in the composer's state,
 * and the payment page is a full page load away, so it is kept here to be restored on return (§8.3).
 */
const blockSchema = z.object({
  code: z.string(),
  pool: z.enum(["general", "web_search"]).nullable(),
  resetAt: z.string().nullable(),
  message: z.string(),
  draftKey: z.string(),
});
export type PendingBlock = z.output<typeof blockSchema>;

const pendingSchema = z.object({
  /** The action's idempotency key, also the reference shown if it cannot be confirmed. */
  id: z.string(),
  kind: kindSchema,
  tier: z.string().nullable(),
  interval: z.string().nullable(),
  userId: z.string(),
  /** The in-app path the student left from, already checked as one. */
  from: z.string().nullable(),
  baseline: baselineSchema,
  block: blockSchema.nullable(),
  startedAt: z.number(),
  /** When the payment page sent the student back, and how; null until then. */
  returnedAt: z.number().nullable(),
  outcome: outcomeSchema.nullable(),
});
export type PendingPurchase = z.output<typeof pendingSchema>;

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedValue: PendingPurchase | null = null;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    // Storage refused (a privacy mode): nothing can be followed across the trip, and nothing is claimed.
    return null;
  }
}

function emit() {
  for (const listener of listeners) listener();
}

/** The record as stored, parsed once per change; anything malformed reads as none. */
function readStored(): PendingPurchase | null {
  const raw = storage()?.getItem(KEY) ?? null;
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  cachedValue = null;
  if (raw === null) return null;
  try {
    const parsed = pendingSchema.safeParse(JSON.parse(raw));
    if (parsed.success) cachedValue = parsed.data;
    else log.warn("A pending purchase in storage did not match its shape; it is ignored");
  } catch {
    log.warn("A pending purchase in storage was not JSON; it is ignored");
  }
  return cachedValue;
}

/**
 * The pending purchase for `userId`, or null: none, another account's, or older than a day. Another
 * account's record is never read, so a purchase is never confirmed for the wrong person.
 */
export function readPending(userId: string, now: number = Date.now()): PendingPurchase | null {
  const pending = readStored();
  if (pending === null) return null;
  if (pending.userId !== userId || now - pending.startedAt > PENDING_LIFETIME_MS) return null;
  return pending;
}

/** Written just before leaving for a payment page. One per tab: a new purchase replaces the last. */
export function writePending(pending: PendingPurchase): void {
  try {
    storage()?.setItem(KEY, JSON.stringify(pending));
  } catch {
    log.warn("The pending purchase could not be stored; its return will not be followed");
  }
  emit();
}

/** Records how the payment page sent the student back. */
export function markReturned(outcome: ReturnOutcome, now: number = Date.now()): void {
  const pending = readStored();
  if (pending === null) return;
  writePending({ ...pending, returnedAt: now, outcome });
}

export function clearPending(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Nothing more to do: the record ages out on its own.
  }
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The pending purchase for this account, re-read whenever this tab writes or clears it. */
export function usePendingPurchase(userId: string): PendingPurchase | null {
  return useSyncExternalStore(subscribe, () => readPending(userId));
}
