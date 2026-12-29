import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { z } from "../../lib/api/zod";
import { logger } from "../../lib/log/log";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";

/**
 * The billing state every signed-in page shares (21-plans-usage-billing-architecture.md §6): the pending
 * purchase, what the follower knows about it, what a page says on return, a busy payment button, and the
 * signal other tabs hear. One module, because the first page reads it: one small chunk rather than
 * several (FRONTEND_TECH_STACK.md §8.1 D). Nothing here calls the API.
 */

const log = logger("billing", "state");

/** A value some components show, changed from outside React and heard through `useSyncExternalStore`. */
function signal<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      if (Object.is(next, value)) return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// ---------- The pending purchase (§8.1) ----------

/*
 * What this tab left for a payment page to do, written just before leaving and read when the student
 * comes back. Kept in the tab's session storage, which survives the same-tab trip to another origin and
 * back, and ends with the tab: a purchase is followed by the tab that started it. It holds nothing secret
 * and is never sent anywhere.
 */

const PENDING_KEY = "eulen.billing.pending";

/** A record older than this is dropped unread: a payment page the backend opened does not outlive a day. */
export const PENDING_LIFETIME_MS = 24 * 60 * 60 * 1000;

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

/** Changes whenever this tab writes or clears the record, so readers parse it again. */
const pendingVersion = signal(0);
let cachedRaw: string | null = null;
let cachedValue: PendingPurchase | null = null;

function sessionStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    // Storage refused (a privacy mode): nothing can be followed across the trip, and nothing is claimed.
    return null;
  }
}

/** The record as stored, parsed once per change; anything malformed reads as none. */
function readStored(): PendingPurchase | null {
  const raw = sessionStore()?.getItem(PENDING_KEY) ?? null;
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
    sessionStore()?.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    log.warn("The pending purchase could not be stored; its return will not be followed");
  }
  pendingVersion.set(pendingVersion.get() + 1);
}

/** Records how the payment page sent the student back. */
export function markReturned(outcome: ReturnOutcome, now: number = Date.now()): void {
  const pending = readStored();
  if (pending === null) return;
  writePending({ ...pending, returnedAt: now, outcome });
}

export function clearPending(): void {
  try {
    sessionStore()?.removeItem(PENDING_KEY);
  } catch {
    // Nothing more to do: the record ages out on its own.
  }
  pendingVersion.set(pendingVersion.get() + 1);
}

/** The pending purchase for this account, read again whenever this tab writes or clears it. */
export function usePendingPurchase(userId: string): PendingPurchase | null {
  return useSyncExternalStore(pendingVersion.subscribe, () => readPending(userId));
}

// ---------- What the follower knows (§9.3) ----------

/** Written only by the purchase follower; shown by the plan page's banner and the composer's block. */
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

const confirmation = signal<Confirmation | null>(null);
let checkAgain: (() => void) | null = null;

export function setConfirmation(next: Confirmation | null): void {
  const current = confirmation.get();
  if (
    next !== null &&
    current !== null &&
    next.state === current.state &&
    next.reference === current.reference &&
    next.checking === current.checking
  ) {
    return;
  }
  confirmation.set(next);
}

/** The follower hands over how to read again now; the page's Check again calls it. */
export function setCheckAgain(handler: (() => void) | null): void {
  checkAgain = handler;
}

export function requestCheckAgain(): void {
  checkAgain?.();
}

export function useConfirmation(): Confirmation | null {
  return useSyncExternalStore(confirmation.subscribe, confirmation.get);
}

// ---------- What a page says on return (§8.3) ----------

/**
 * What a destination says once when the student comes back from a payment page without finishing: set by
 * the return route, shown in place by the page it lands on, gone when dismissed or the student moves on.
 */
export type ReturnNotice = "cancelled" | "cardNotSaved";

const returnNotice = signal<ReturnNotice | null>(null);

export function setReturnNotice(notice: ReturnNotice | null): void {
  returnNotice.set(notice);
}

export function useReturnNotice(): ReturnNotice | null {
  return useSyncExternalStore(returnNotice.subscribe, returnNotice.get);
}

/**
 * The composer's block as it was when the student left to buy extra credits, with the credits they had
 * then, handed back once on return: the block lived only in the composer's state, and the payment page
 * was a full page load away.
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

// ---------- A payment button that is busy leaving (§8.4) ----------

/**
 * Which of a page's payment buttons is busy leaving. Back from the payment page can restore the page from
 * the back-forward cache with that button still busy, so a restored page starts idle again.
 */
export function useBusyUntilShown() {
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  return [busy, setBusy] as const;
}

// ---------- Other tabs (§13.2) ----------

/*
 * Telling this browser's other tabs that the plan or the credits changed, the way the interface's
 * preferences already cross tabs: a value written to local storage, heard as a `storage` event
 * everywhere else. It carries a time and nothing about the account.
 */
const CHANGED_KEY = "eulen.billing.changed";

export function signalBillingChanged(now: number = Date.now()): void {
  try {
    window.localStorage.setItem(CHANGED_KEY, String(now));
  } catch {
    // Storage refused: other tabs see the change when their own reads go stale.
  }
}

/** In every signed-in tab: another tab's confirmed change refreshes this one's plan and allowance. */
export function useBillingChangedElsewhere(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== CHANGED_KEY) return;
      void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
      void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient]);
}

// ---------- Comparing the backend's amounts ----------

interface DecimalParts {
  /** Below zero. Zero itself has no sign, however it is written. */
  negative: boolean;
  whole: string;
  fraction: string;
}

function decimalParts(value: string): DecimalParts {
  const written = value.trim();
  const [digits = "", fraction = ""] = written.replace(/^[+-]/u, "").split(".");
  const whole = digits.replace(/^0+(?=\d)/u, "") || "0";
  const rest = fraction.replace(/0+$/u, "");
  return {
    negative: written.startsWith("-") && (whole !== "0" || rest !== ""),
    whole,
    fraction: rest,
  };
}

/** Whether one amount is further from zero than another, their signs set aside. */
function largerMagnitude(left: DecimalParts, right: DecimalParts): boolean {
  if (left.whole.length !== right.whole.length) return left.whole.length > right.whole.length;
  if (left.whole !== right.whole) return left.whole > right.whole;
  const width = Math.max(left.fraction.length, right.fraction.length);
  return left.fraction.padEnd(width, "0") > right.fraction.padEnd(width, "0");
}

/**
 * Whether one decimal string is greater than another, compared as written and never computed with (the
 * backend's amounts are decimals, `CLAUDE.md` §1.1). Either may be below zero: extra credits are charged
 * after the work, so their balance can be (eulen-backend architecture §32.155).
 */
export function decimalGreater(a: string, b: string): boolean {
  const left = decimalParts(a);
  const right = decimalParts(b);
  if (left.negative !== right.negative) return right.negative;
  return left.negative ? largerMagnitude(right, left) : largerMagnitude(left, right);
}
