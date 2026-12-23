import { describe, expect, it } from "vitest";
import type { ComparisonRow } from "../../../../src/features/billing/compare";
import type { PublishedPlans } from "../../../../src/features/capabilities/api";
import { addsOver, includedIn, offer, periodShown, periods, tiersShown } from "./cards";

const matrix = {
  reasoning_levels: ["none"],
  deep_research: "none",
  council: false,
  agent_tasks: false,
  study_groups: false,
  study_group_membership: false,
  weekly_recap: false,
  dashboard: "none",
  writer: "document",
};

function published(plans: PublishedPlans["plans"], defaultInterval = "year"): PublishedPlans {
  return {
    reasoning: { levels: ["none"], default: "none" },
    tiers: { idle: matrix, plus: matrix, pro: matrix, max: matrix, enterprise: matrix },
    plans,
    default_interval: defaultInterval,
    allowances: null,
    tier_limits: null,
    deep_research_runs_per_5d: null,
  };
}

const price = (tier: string, interval: string, amount = "9.00") => ({
  tier,
  interval,
  amount,
  currency: "USD",
  daily_equivalent: "0.30",
});

describe("Pricing's cards", () => {
  it("show every plan the app can name, in the backend's order", () => {
    expect(tiersShown(published([]))).toEqual(["idle", "plus", "pro", "max"]);
  });

  it("open on the backend's default period, then any other priced one", () => {
    const answer = published([price("plus", "month"), price("plus", "year")], "year");
    expect(periods(answer)).toEqual(["year", "month"]);
    expect(periodShown(answer, null)).toBe("year");
    expect(periodShown(answer, "month")).toBe("month");
    // A period in the address that nothing is priced in is not shown.
    expect(periodShown(answer, "week")).toBe("year");
  });

  it("have no period when nothing is for sale", () => {
    expect(periods(published([]))).toEqual([]);
    expect(periodShown(published([]), "year")).toBeNull();
  });

  it("price a plan in the period shown, or point to the period it is priced in", () => {
    const answer = published([price("plus", "month"), price("plus", "year"), price("pro", "year")]);
    expect(offer(answer, "plus", "month")).toMatchObject({
      kind: "priced",
      plan: { interval: "month" },
    });
    expect(offer(answer, "pro", "month")).toEqual({ kind: "elsewhere", other: "year" });
    expect(offer(answer, "max", "month")).toEqual({ kind: "unpriced" });
    expect(offer(answer, "plus", null)).toEqual({ kind: "elsewhere", other: "month" });
  });

  it("list what each plan adds over the one before, from the comparison's rows", () => {
    const rows: ComparisonRow[] = [
      {
        id: "council",
        label: "Council",
        values: { idle: "No", plus: "No", pro: "No", max: "Yes" },
      },
      {
        id: "allowance",
        label: "Usage allowance",
        values: { idle: "1×", plus: "2×", pro: "4×", max: "6×" },
      },
    ];
    expect(addsOver(rows, ["idle", "plus", "pro", "max"])).toEqual({
      idle: [],
      plus: [{ label: "Usage allowance", value: "2×" }],
      pro: [{ label: "Usage allowance", value: "4×" }],
      max: [
        { label: "Council", value: "Yes" },
        { label: "Usage allowance", value: "6×" },
      ],
    });
  });

  it("list what the free plan includes: every row it has, none it doesn't", () => {
    const rows: ComparisonRow[] = [
      {
        id: "allowance",
        label: "Usage allowance",
        values: { idle: "One free answer", plus: "Plus's" },
      },
      { id: "council", label: "Council", values: { idle: "Not included", plus: "Not included" } },
      { id: "writer", label: "Writer", values: { idle: "Your documents", plus: "More" } },
    ];
    expect(includedIn(rows, "idle", ["Not included"])).toEqual([
      { label: "Usage allowance", value: "One free answer" },
      { label: "Writer", value: "Your documents" },
    ]);
  });
});
