import type { ComparisonRow } from "../../../../src/features/billing/compare";
import { offerFor } from "../../../../src/features/billing/compare";
import { isNamedPlan } from "../../../../src/features/billing/words";
import type { Plan, PublishedPlans } from "../../../../src/features/capabilities/api";

/*
 * What Pricing's four cards show (docs/design/48-site-pricing.md §2; wireframes 04, 05), from the
 * backend's answer and the app's comparison rows, never from a list of the site's own. Kept apart from
 * the page so the rules can be tested without drawing it.
 */

/** The free plan: never in `plans` (it has no price), always startable. */
export const FREE_TIER = "idle";

/**
 * Every plan the backend describes, in its order (the tier ladder), each one the app has a name for:
 * a plan the catalog can't name is left out rather than shown by its identifier.
 */
export function tiersShown(published: PublishedPlans): string[] {
  return Object.keys(published.tiers).filter((tier) => isNamedPlan(tier));
}

/**
 * The billing periods something is priced in: the backend's default first, then the rest in the order
 * they are served. Empty when nothing is for sale.
 */
export function periods(published: PublishedPlans): string[] {
  const served: string[] = [];
  for (const plan of published.plans) {
    if (!served.includes(plan.interval)) served.push(plan.interval);
  }
  return served.includes(published.default_interval)
    ? [
        published.default_interval,
        ...served.filter((value) => value !== published.default_interval),
      ]
    : served;
}

/** The period the page shows: the one in the address if something is priced in it, else the first. */
export function periodShown(published: PublishedPlans, asked: string | null): string | null {
  const priced = periods(published);
  if (asked !== null && priced.includes(asked)) return asked;
  return priced[0] ?? null;
}

/** What a paid plan's card holds in the period shown. */
export type Offer =
  | { kind: "priced"; plan: Plan }
  /** Not priced in this period, but in `other`: the card says so and offers that period instead. */
  | { kind: "elsewhere"; other: string }
  /** Not for sale in any period: the card shows what it includes, without a price or Choose. */
  | { kind: "unpriced" };

export function offer(published: PublishedPlans, tier: string, interval: string | null): Offer {
  const plan = interval === null ? undefined : offerFor(published.plans, tier, interval);
  if (plan !== undefined) return { kind: "priced", plan };
  const other = published.plans.find((candidate) => candidate.tier === tier);
  return other === undefined ? { kind: "unpriced" } : { kind: "elsewhere", other: other.interval };
}

/**
 * What each plan adds over the one before it, from the comparison's rows: every row whose value for
 * this plan differs from the previous plan's, in the rows' order, as its label and this plan's value.
 * The first plan has nothing before it, so nothing is listed for it here.
 */
export function addsOver(
  rows: readonly ComparisonRow[],
  tiers: readonly string[],
): Record<string, { label: string; value: string }[]> {
  const adds: Record<string, { label: string; value: string }[]> = {};
  tiers.forEach((tier, index) => {
    const before = tiers[index - 1];
    adds[tier] =
      before === undefined
        ? []
        : rows
            .filter((row) => row.values[tier] !== row.values[before])
            .map((row) => ({ label: row.label, value: row.values[tier] ?? "" }));
  });
  return adds;
}

/**
 * What a plan includes on its own, for the first plan, which has none before it to add to: every row
 * it has, in the rows' order, leaving out the ones whose value says it isn't included (`notIncluded`,
 * the catalog's words for that).
 */
export function includedIn(
  rows: readonly ComparisonRow[],
  tier: string,
  notIncluded: readonly string[],
): { label: string; value: string }[] {
  return rows.flatMap((row) => {
    const value = row.values[tier];
    return value === undefined || notIncluded.includes(value) ? [] : [{ label: row.label, value }];
  });
}
