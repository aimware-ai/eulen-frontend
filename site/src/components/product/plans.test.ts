import { describe, expect, it } from "vitest";
import type { ComparisonRow } from "../../../../src/features/billing/compare";
import type { CapabilityMatrix, PublishedPlans } from "../../../../src/features/capabilities/api";
import { inclusion, rowValues } from "./plans";

/** A plan's matrix as the backend publishes it today (eulen/accounts/entitlements.py MATRIX). */
function matrix(overrides: Partial<CapabilityMatrix>): CapabilityMatrix {
  return {
    reasoning_levels: ["none", "low", "high", "max"],
    queue_priority: "priority",
    deep_research: "limited",
    council: false,
    agent_tasks: false,
    study_groups: false,
    study_group_membership: true,
    weekly_recap: true,
    dashboard: "basic",
    writer: "structured",
    card_sets: true,
    card_generation: true,
    writer_drafting: true,
    ...overrides,
  };
}

const published: PublishedPlans = {
  reasoning: { levels: ["none", "low", "high", "max"], default: "high" },
  tiers: {
    idle: matrix({
      reasoning_levels: ["none", "low", "high"],
      queue_priority: "standard",
      deep_research: "none",
      study_group_membership: false,
      weekly_recap: false,
      dashboard: "none",
      writer: "document",
      card_generation: false,
      writer_drafting: false,
    }),
    plus: matrix({}),
    pro: matrix({}),
    max: matrix({
      queue_priority: "highest",
      deep_research: "full",
      council: true,
      agent_tasks: true,
      study_groups: true,
      dashboard: "full",
      writer: "high_throughput",
    }),
  },
  plans: [],
  default_interval: "year",
  allowances: null,
  tier_limits: null,
  deep_research_runs_per_5d: { idle: null, plus: 1, pro: 2, max: null },
};

const included = (rule: Parameters<typeof inclusion>[1], facts = published) =>
  inclusion(facts, rule)?.flatMap((mark) => (mark.included ? [mark.tier] : []));

describe("Product's plans, read from the backend's matrix", () => {
  it("names every plan in the backend's order, a part no entitlement gates in each", () => {
    expect(inclusion(published, "every")).toEqual([
      { tier: "idle", included: true },
      { tier: "plus", included: true },
      { tier: "pro", included: true },
      { tier: "max", included: true },
    ]);
  });

  it("marks each chapter's plans as the matrix does", () => {
    expect(included("dashboard")).toEqual(["plus", "pro", "max"]);
    expect(included("tasks")).toEqual(["max"]);
    expect(included("groupMembership")).toEqual(["plus", "pro", "max"]);
    expect(included("groupCreation")).toEqual(["max"]);
    expect(included("cardSets")).toEqual(["idle", "plus", "pro", "max"]);
    expect(included("cardGeneration")).toEqual(["plus", "pro", "max"]);
    expect(included("writerDrafting")).toEqual(["plus", "pro", "max"]);
    expect(included("sheetsAndSlides")).toEqual(["plus", "pro", "max"]);
    expect(included("council")).toEqual(["max"]);
    expect(included("deepResearch")).toEqual(["plus", "pro", "max"]);
    expect(included("weeklyRecap")).toEqual(["plus", "pro", "max"]);
  });

  it("finds the deepest thinking level from the deployment's own order", () => {
    expect(included("deepest")).toEqual(["plus", "pro", "max"]);
    const shallower: PublishedPlans = {
      ...published,
      reasoning: { levels: ["none", "low", "high"], default: "high" },
    };
    expect(included("deepest", shallower)).toEqual(["idle", "plus", "pro", "max"]);
  });

  it("says nothing where a plan's matrix doesn't say, rather than guess", () => {
    const older: PublishedPlans = {
      ...published,
      tiers: { ...published.tiers, plus: matrix({ card_generation: undefined }) },
    };
    expect(inclusion(older, "cardGeneration")).toBeNull();
    expect(inclusion({ ...published, tiers: {} }, "every")).toBeNull();
  });

  it("leaves out a plan the app has no name for", () => {
    const grown: PublishedPlans = {
      ...published,
      tiers: { ...published.tiers, ultra: matrix({ agent_tasks: true }) },
    };
    expect(included("tasks", grown)).toEqual(["max"]);
  });

  it("gives deep research's values for the plans that include it, in the comparison's words", () => {
    const rows: ComparisonRow[] = [
      {
        id: "deepResearch",
        label: "Deep research",
        values: {
          idle: "Not included",
          plus: "1 run every 5 days",
          pro: "2 runs every 5 days",
          max: "Within your allowance",
        },
      },
    ];
    expect(rowValues(published, rows, "deepResearch", "deepResearch")).toEqual([
      { tier: "plus", value: "1 run every 5 days" },
      { tier: "pro", value: "2 runs every 5 days" },
      { tier: "max", value: "Within your allowance" },
    ]);
    // The comparison leaves out a row it has no words for; the note goes with it.
    expect(rowValues(published, [], "deepResearch", "deepResearch")).toBeNull();
  });
});
