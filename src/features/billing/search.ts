import { z } from "../../lib/api/zod";
import type { ReturnOutcome } from "./state";

/**
 * What the plans addresses hold (21-plans-usage-billing-architecture.md §5), checked key by key: a
 * malformed value is dropped rather than failing the page, and anything else is left out.
 */

export interface PlansSearch {
  /** The billing period shown; absent for the backend's default. */
  interval?: "year" | "month";
}

export function validatePlansSearch(search: Record<string, unknown>): PlansSearch {
  const interval = z.enum(["year", "month"]).safeParse(search["interval"]);
  return interval.success ? { interval: interval.data } : {};
}

export interface ReturnSearch {
  outcome?: ReturnOutcome;
}

export function validateReturnSearch(search: Record<string, unknown>): ReturnSearch {
  const outcome = z.enum(["completed", "cancelled", "portal"]).safeParse(search["outcome"]);
  return outcome.success ? { outcome: outcome.data } : {};
}
