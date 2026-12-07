import type { Capabilities, Usage } from "../capabilities";
import type { Baseline, PendingPurchase } from "./pending";

/**
 * How a purchase is confirmed after the student comes back (21-plans-usage-billing-architecture.md §9):
 * the backend learns the outcome from Stripe's webhook after the return, so the client reads the plan
 * (or the credits) again on a bounded schedule and says honestly what it knows meanwhile.
 */

const SECOND = 1000;

/** The fast phase's reads, in seconds from the return: the normal path, a webhook processed in seconds. */
export const FAST_READS_S = [0, 1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 60] as const;
/** The patient phase reads this often, while the page is visible. */
export const PATIENT_INTERVAL_MS = 30 * SECOND;
/**
 * When the follower stops reading on its own: one missed hand-off to the backend's worker, one pass of
 * its five-minute sweeper (`eulen/billing/jobs.py` `SWEEP_INTERVAL`) and the processing, with margin.
 */
export const STOP_AFTER_MS = 10 * 60 * SECOND;
/** Reads that fail in a row before the page says it can't check right now. */
export const FAILURES_BEFORE_NOTICE = 3;

export type ConfirmationPhase = "fast" | "patient" | "stopped";

export function phaseAt(elapsedMs: number): ConfirmationPhase {
  if (elapsedMs >= STOP_AFTER_MS) return "stopped";
  return elapsedMs > (FAST_READS_S.at(-1) ?? 0) * SECOND ? "patient" : "fast";
}

/**
 * How long to wait, from `elapsedMs` after the return, before the next scheduled read; null once the
 * schedule has stopped. Never negative.
 */
export function nextReadDelay(elapsedMs: number): number | null {
  if (elapsedMs >= STOP_AFTER_MS) return null;
  for (const second of FAST_READS_S) {
    const at = second * SECOND;
    if (at > elapsedMs) return at - elapsedMs;
  }
  const fastEnd = (FAST_READS_S.at(-1) ?? 0) * SECOND;
  const sinceFast = elapsedMs - fastEnd;
  const next = fastEnd + (Math.floor(sinceFast / PATIENT_INTERVAL_MS) + 1) * PATIENT_INTERVAL_MS;
  return next >= STOP_AFTER_MS ? null : next - elapsedMs;
}

/** Statuses whose plan a card or an invoice is paying for now: the plan is in force. */
const IN_FORCE: ReadonlySet<string> = new Set(["active", "past_due", "institutional"]);

/** What the backend reports, at the moment the purchase was left for or now. */
export function baselineOf(capabilities: Capabilities, usage: Usage | undefined): Baseline {
  return {
    tier: capabilities.tier,
    heldTier: capabilities.held_tier,
    status: capabilities.status,
    periodEnd: capabilities.account?.current_period_end ?? null,
    endsAtPeriodEnd: capabilities.account?.ends_at_period_end ?? null,
    institution: capabilities.account?.institution_name ?? null,
    overageCredits: usage?.overage_credits ?? null,
  };
}

/**
 * Whether one decimal string is greater than another, compared as written and never computed with (the
 * backend's amounts are decimals, `CLAUDE.md` §1.1). Both are non-negative amounts the backend formats.
 */
function decimalParts(value: string): { whole: string; fraction: string } {
  const [whole = "0", fraction = ""] = value.trim().split(".");
  return { whole: whole.replace(/^0+(?=\d)/u, ""), fraction: fraction.replace(/0+$/u, "") };
}

export function decimalGreater(a: string, b: string): boolean {
  const left = decimalParts(a);
  const right = decimalParts(b);
  if (left.whole.length !== right.whole.length) return left.whole.length > right.whole.length;
  if (left.whole !== right.whole) return left.whole > right.whole;
  const width = Math.max(left.fraction.length, right.fraction.length);
  return left.fraction.padEnd(width, "0") > right.fraction.padEnd(width, "0");
}

/**
 * Whether the backend now shows what the pending purchase was for (§9.3). For billing settings, any
 * change from the baseline: what the student changed there is what is announced.
 */
export function isConfirmed(
  pending: PendingPurchase,
  capabilities: Capabilities | undefined,
  usage: Usage | undefined,
): boolean {
  switch (pending.kind) {
    case "subscription":
      return (
        capabilities !== undefined &&
        capabilities.tier === pending.tier &&
        (capabilities.status === "active" || capabilities.status === "past_due")
      );
    case "overage":
      return (
        usage !== undefined &&
        pending.baseline.overageCredits !== null &&
        decimalGreater(usage.overage_credits, pending.baseline.overageCredits)
      );
    case "portal": {
      if (capabilities === undefined) return false;
      const now = baselineOf(capabilities, usage);
      const before = pending.baseline;
      return (
        now.tier !== before.tier ||
        now.status !== before.status ||
        now.periodEnd !== before.periodEnd ||
        now.endsAtPeriodEnd !== before.endsAtPeriodEnd
      );
    }
    case "fallback_card":
      // Confirmed by the seat-fallback read's `card_on_file`, which the follower checks itself.
      return false;
    default: {
      const unhandled: never = pending.kind;
      return unhandled;
    }
  }
}

/** Whether the plan the account is on now is one a card or an institution is paying for. */
export function inForce(capabilities: Capabilities): boolean {
  return IN_FORCE.has(capabilities.status) && !capabilities.dormant;
}
