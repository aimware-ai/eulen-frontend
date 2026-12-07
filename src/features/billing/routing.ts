import type { PendingPurchase, ReturnOutcome } from "./state";

/** Where the return goes, and what it says on arrival (§8.3). */
export interface ReturnPlan {
  /** An in-app path. */
  to: string;
  /** What the destination says once on arrival; null for nothing. */
  notice: "cancelled" | "cardNotSaved" | null;
  /** Whether the pending purchase is recorded as returned (and followed), cleared, or left as it was. */
  pending: "returned" | "cleared" | "kept";
}

/**
 * The return's table (§8.3), every row. `pending` is this tab's purchase for the signed-in account, or
 * null: a return with no purchase this tab started makes no claim about one.
 */
export function planReturn(
  outcome: ReturnOutcome | undefined,
  pending: PendingPurchase | null,
): ReturnPlan {
  const from = pending?.from ?? null;
  if (pending === null || outcome === undefined) {
    return { to: "/plan", notice: null, pending: "kept" };
  }
  switch (pending.kind) {
    case "subscription":
      if (outcome === "completed") return { to: "/plan", notice: null, pending: "returned" };
      if (outcome === "cancelled") return { to: "/plans", notice: "cancelled", pending: "cleared" };
      break;
    case "overage":
      if (outcome === "completed")
        return { to: from ?? "/plan", notice: null, pending: "returned" };
      if (outcome === "cancelled") {
        return { to: from ?? "/plan", notice: "cancelled", pending: "cleared" };
      }
      break;
    case "fallback_card":
      if (outcome === "completed") return { to: "/plan", notice: null, pending: "returned" };
      if (outcome === "cancelled") {
        return { to: "/plan", notice: "cardNotSaved", pending: "cleared" };
      }
      break;
    case "portal":
      if (outcome === "portal") return { to: from ?? "/plan", notice: null, pending: "returned" };
      break;
    default: {
      const unhandled: never = pending.kind;
      return unhandled;
    }
  }
  // An outcome that does not fit this purchase: refresh, claim nothing, keep the record for its own.
  return { to: "/plan", notice: null, pending: "kept" };
}
