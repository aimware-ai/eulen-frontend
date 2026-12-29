import { createIntl } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES as APP_MESSAGES } from "../../lib/i18n/messages";
import { BILLING_MESSAGES } from "./messages";

/** The plans pages' words as they see them: the app's, with their own merged over them. */
const MESSAGES = {
  en: { ...APP_MESSAGES.en, ...BILLING_MESSAGES.en },
  ar: { ...APP_MESSAGES.ar, ...BILLING_MESSAGES.ar },
};
import { type Capabilities, capabilitiesSchema, type Usage } from "../capabilities/api";
import { ADVERTISED_ALLOWANCE, comparisonRows, offerFor, paidTiers } from "./compare";
import { baselineOf, isConfirmed, nextReadDelay, phaseAt, STOP_AFTER_MS } from "./confirm";
import { refusalOf } from "./failures";
import {
  clearPending,
  decimalGreater,
  markReturned,
  PENDING_LIFETIME_MS,
  type PendingPurchase,
  readPending,
  setRestoredBlock,
  takeRestoredBlock,
  writePending,
} from "./state";
import { planReturn } from "./routing";
import { validatePlansSearch, validateReturnSearch } from "./search";
import { standingOf } from "./standing";
import { grantedLine } from "./words";
import { resetTime } from "../chat/limits";

const matrix = (overrides: Record<string, unknown> = {}) => ({
  reasoning_levels: ["none", "low", "high", "max"],
  queue_priority: "priority",
  deep_research: "limited",
  council: false,
  study_groups: false,
  study_group_membership: true,
  dashboard: "basic",
  weekly_recap: true,
  writer: "structured",
  card_sets: true,
  card_generation: true,
  writer_drafting: true,
  ...overrides,
});

/** A capabilities response in the backend's shape (eulen/accounts/capabilities.py), parsed as the app does. */
function capabilities(overrides: Record<string, unknown> = {}): Capabilities {
  return capabilitiesSchema.parse({
    tier: "idle",
    held_tier: "idle",
    status: "active",
    dormant: false,
    capabilities: matrix({
      reasoning_levels: ["none", "low"],
      queue_priority: "standard",
      study_group_membership: false,
    }),
    reasoning: { levels: ["none", "low", "high", "max"], default: "low" },
    tiers: {
      idle: matrix({
        reasoning_levels: ["none", "low"],
        queue_priority: "standard",
        deep_research: "none",
        study_group_membership: false,
        dashboard: "none",
        weekly_recap: false,
      }),
      plus: matrix(),
      pro: matrix(),
      max: matrix({
        queue_priority: "highest",
        deep_research: "full",
        council: true,
        agent_tasks: true,
        study_groups: true,
        dashboard: "full",
      }),
    },
    plans: [
      { tier: "plus", interval: "month", amount: "9", currency: "usd", daily_equivalent: "0.30" },
      { tier: "plus", interval: "year", amount: "89", currency: "usd", daily_equivalent: "0.24" },
      { tier: "pro", interval: "month", amount: "19", currency: "usd", daily_equivalent: "0.63" },
      { tier: "pro", interval: "year", amount: "179", currency: "usd", daily_equivalent: "0.49" },
      { tier: "max", interval: "month", amount: "39", currency: "usd", daily_equivalent: "1.30" },
    ],
    default_interval: "year",
    tier_limits: {
      idle: [
        { pool: "general", capacity_5h: "0", capacity_5d: "0" },
        { pool: "web_search", capacity_5h: "0", capacity_5d: "0" },
      ],
      plus: [
        { pool: "general", capacity_5h: "88", capacity_5d: "289" },
        { pool: "web_search", capacity_5h: "14", capacity_5d: "48" },
      ],
      pro: [
        { pool: "general", capacity_5h: "200", capacity_5d: "653" },
        { pool: "web_search", capacity_5h: "28", capacity_5d: "98" },
      ],
      max: [
        { pool: "general", capacity_5h: "422", capacity_5d: "1374" },
        { pool: "web_search", capacity_5h: "58", capacity_5d: "200" },
      ],
    },
    deep_research_runs_per_5d: { idle: null, plus: 1, pro: 2, max: null },
    account: {
      interval: null,
      current_period_end: null,
      ends_at_period_end: false,
      payer: "none",
      institution_name: null,
      has_billing_account: false,
    },
    ...overrides,
  });
}

const pool = (overrides: Record<string, unknown> = {}) => ({
  pool: "general",
  remaining_5h: "40",
  remaining_5d: "200",
  capacity_5h: "88",
  capacity_5d: "289",
  fraction_remaining: "0.45",
  near: false,
  ...overrides,
});

function usage(overageCredits = "0"): Usage {
  return {
    general: pool(),
    web_search: pool({ pool: "web_search" }),
    overage_credits: overageCredits,
    free_allowance: null,
    message_block: null,
  };
}

function pending(overrides: Partial<PendingPurchase> = {}): PendingPurchase {
  return {
    id: "key-1",
    kind: "subscription",
    tier: "plus",
    interval: "year",
    userId: "user-1",
    from: "/chat/abc",
    baseline: baselineOf(capabilities(), usage("10")),
    block: null,
    startedAt: Date.now(),
    returnedAt: null,
    outcome: null,
    ...overrides,
  };
}

function intlFor(locale: "en" | "ar") {
  return createIntl({
    locale: LOCALES[locale].intlLocale,
    messages: MESSAGES[locale],
    onError: (error) => {
      throw error;
    },
  });
}

describe("the confirmation schedule (doc 21 §9.2)", () => {
  it("reads at the fast phase's times, then every 30 s, and stops at 10 minutes", () => {
    const reads: number[] = [];
    let elapsed = 0;
    for (;;) {
      const delay = nextReadDelay(elapsed);
      if (delay === null) break;
      expect(delay).toBeGreaterThan(0);
      elapsed += delay;
      reads.push(elapsed / 1000);
    }
    // The first read is on arrival (0 s), before the schedule is asked.
    expect(reads.slice(0, 12)).toEqual([1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 60]);
    expect(reads.slice(12, 14)).toEqual([90, 120]);
    expect(reads.at(-1)).toBe(570);
    // 1 arrival read + every scheduled one: 30 at most (doc 21 §9.2).
    expect(reads.length + 1).toBe(30);
  });

  it("names the phase by the time since the return", () => {
    expect(phaseAt(0)).toBe("fast");
    expect(phaseAt(60_000)).toBe("fast");
    expect(phaseAt(60_001)).toBe("patient");
    expect(phaseAt(STOP_AFTER_MS)).toBe("stopped");
    expect(nextReadDelay(STOP_AFTER_MS)).toBeNull();
  });
});

describe("decimal comparison", () => {
  it.each([
    ["10.5", "10.25", true],
    ["10.25", "10.5", false],
    ["100", "99.999", true],
    ["007", "7", false],
    ["7.10", "7.1", false],
    ["0.001", "0", true],
    // Extra credits bought from a balance below zero (eulen-backend architecture §32.155).
    ["8.300000", "-1.700000", true],
    ["-1.700000", "8.300000", false],
    ["-2.300000", "-12.300000", true],
    ["-12.300000", "-2.300000", false],
    ["-12.300000", "-12.3", false],
    ["37.700000", "27.700000", true],
    ["0.000000", "-0.000001", true],
    ["-0.000000", "0", false],
    ["0", "-0.000000", false],
  ])("%s > %s is %s", (a, b, expected) => {
    expect(decimalGreater(a, b)).toBe(expected);
  });
});

describe("when a purchase counts as confirmed (doc 21 §9.3)", () => {
  it("a plan: the chosen tier in force, not a dormant one being paid for", () => {
    const purchase = pending();
    expect(isConfirmed(purchase, capabilities(), undefined)).toBe(false);
    // Stripe created it before the first payment finished: held, dormant, still confirming.
    const incomplete = capabilities({ held_tier: "plus", status: "paused", dormant: true });
    expect(isConfirmed(purchase, incomplete, undefined)).toBe(false);
    expect(
      isConfirmed(purchase, capabilities({ tier: "plus", held_tier: "plus" }), undefined),
    ).toBe(true);
    const retrying = capabilities({ tier: "plus", held_tier: "plus", status: "past_due" });
    expect(isConfirmed(purchase, retrying, undefined)).toBe(true);
  });

  it("extra credits: more than before leaving, and never on a read that failed", () => {
    const purchase = pending({ kind: "overage", tier: null, interval: null });
    expect(isConfirmed(purchase, undefined, usage("10"))).toBe(false);
    expect(isConfirmed(purchase, undefined, usage("10.5"))).toBe(true);
    expect(isConfirmed(purchase, undefined, undefined)).toBe(false);
  });

  it("billing settings: any change from before, so a change is announced and nothing else", () => {
    const purchase = pending({ kind: "portal", tier: null, interval: null });
    expect(isConfirmed(purchase, capabilities(), usage("10"))).toBe(false);
    expect(isConfirmed(purchase, capabilities({ tier: "pro", held_tier: "pro" }), usage())).toBe(
      true,
    );
  });
});

describe("the pending purchase (doc 21 §8.1)", () => {
  beforeEach(() => clearPending());
  afterEach(() => clearPending());

  it("is read back for its own account only, and not after a day", () => {
    const record = pending();
    writePending(record);
    expect(readPending("user-1")).toEqual(record);
    expect(readPending("someone-else")).toBeNull();
    expect(readPending("user-1", record.startedAt + PENDING_LIFETIME_MS + 1)).toBeNull();
  });

  it("records the return, and ignores a record that is not its shape", () => {
    writePending(pending());
    markReturned("completed", 123);
    expect(readPending("user-1")).toMatchObject({ returnedAt: 123, outcome: "completed" });
    window.sessionStorage.setItem("eulen.billing.pending", "{not json");
    expect(readPending("user-1")).toBeNull();
  });
});

describe("the return's table (doc 21 §8.3)", () => {
  it.each([
    ["completed", "subscription", "/plan", null, "returned"],
    ["cancelled", "subscription", "/plans", "cancelled", "cleared"],
    ["completed", "overage", "/chat/abc", null, "returned"],
    ["cancelled", "overage", "/chat/abc", "cancelled", "cleared"],
    ["completed", "fallback_card", "/plan", null, "returned"],
    ["cancelled", "fallback_card", "/plan", "cardNotSaved", "cleared"],
    ["portal", "portal", "/chat/abc", null, "returned"],
    ["completed", "portal", "/plan", null, "kept"],
    ["portal", "subscription", "/plan", null, "kept"],
  ] as const)("%s after %s goes to %s", (outcome, kind, to, notice, action) => {
    expect(planReturn(outcome, pending({ kind }))).toEqual({ to, notice, pending: action });
  });

  it("claims nothing about a purchase this tab did not start", () => {
    expect(planReturn("completed", null)).toEqual({ to: "/plan", notice: null, pending: "kept" });
  });

  it("drops what the addresses should not hold", () => {
    expect(validatePlansSearch({ interval: "month", key: "SECRET" })).toEqual({
      interval: "month",
    });
    expect(validatePlansSearch({ interval: "weekly" })).toEqual({});
    expect(validateReturnSearch({ outcome: "completed" })).toEqual({ outcome: "completed" });
    expect(validateReturnSearch({ outcome: "javascript:" })).toEqual({});
  });
});

describe("the comparison (22-plans-brief.md §5.1)", () => {
  it("lists the paid plans in the backend's order, and finds each period's offer", () => {
    const caps = capabilities();
    expect(paidTiers(caps.plans)).toEqual(["plus", "pro", "max"]);
    expect(offerFor(caps.plans, "max", "year")).toBeUndefined();
    expect(offerFor(caps.plans, "pro", "month")?.amount).toBe("19");
  });

  it("advertises one usage allowance, messages and web searches together, as the founders set it", () => {
    // Positioning, not a ratio of the windows (founders, 2026-12-21): the fixture's windows say 2× and 4×.
    expect(ADVERTISED_ALLOWANCE).toEqual({ plus: 1, pro: 4, max: 6 });
    const rows = comparisonRows(intlFor("en"), capabilities(), ["plus", "pro", "max"], "plus");
    expect(rows.filter((row) => row.id === "allowance")).toHaveLength(1);
    expect(rows.map((row) => row.label)).not.toContain("Web searches");
  });

  it("says Idle's allowance as its one free answer, and leaves the row out for a plan with no multiple", () => {
    const caps = capabilities({
      allowances: { idle: "free_session", plus: "windows", pro: "windows", max: "windows" },
    });
    const rows = comparisonRows(intlFor("en"), caps, ["idle", "plus", "pro", "max"], "plus");
    expect(rows.find((row) => row.id === "allowance")?.values).toEqual({
      idle: "One free answer",
      plus: "Plus’s allowance",
      pro: "4× Plus’s allowance",
      max: "6× Plus’s allowance",
    });
    const unknown = comparisonRows(intlFor("en"), caps, ["plus", "elite"], "plus");
    expect(unknown.find((row) => row.id === "allowance")).toBeUndefined();
  });

  it("words every row in both languages, with Arabic's plural forms", () => {
    const caps = capabilities();
    const rows = comparisonRows(intlFor("en"), caps, ["plus", "pro", "max"], "plus");
    expect(rows.map((row) => row.id)).toEqual([
      "allowance",
      "thinking",
      "deepResearch",
      "council",
      "tasks",
      "busy",
      "cards",
      "dashboard",
      "recap",
      "writer",
    ]);
    const byId = Object.fromEntries(rows.map((row) => [row.id, row.values]));
    expect(byId["allowance"]).toEqual({
      plus: "Plus’s allowance",
      pro: "4× Plus’s allowance",
      max: "6× Plus’s allowance",
    });
    expect(byId["deepResearch"]).toEqual({
      plus: "1 run every 5 days",
      pro: "2 runs every 5 days",
      max: "Within your allowance",
    });
    expect(byId["council"]).toEqual({ plus: "Not included", pro: "Not included", max: "Included" });
    expect(byId["tasks"]).toEqual({ plus: "Not included", pro: "Not included", max: "Included" });
    expect(byId["busy"]?.["max"]).toBe("Your messages go first");
    expect(byId["cards"]).toEqual({
      plus: "Made from your material, or written by you",
      pro: "Made from your material, or written by you",
      max: "Made from your material, or written by you",
    });
    expect(byId["dashboard"]).toEqual({
      plus: "Included",
      pro: "Included",
      max: "Included, with your tasks’ deadlines and findings",
    });
    expect(byId["recap"]).toEqual({ plus: "Included", pro: "Included", max: "Included" });
    expect(
      comparisonRows(intlFor("en"), caps, ["idle", "plus"], "plus").find(
        (row) => row.id === "dashboard",
      )?.values,
    ).toEqual({ idle: "Not included", plus: "Included" });
    // A plan that may only write its own sets says so, from the backend's own rule.
    const writeOnly = capabilities({
      tiers: { ...capabilities().tiers, idle: matrix({ card_generation: false }) },
    });
    expect(
      comparisonRows(intlFor("en"), writeOnly, ["idle", "plus"], "plus").find(
        (row) => row.id === "cards",
      )?.values,
    ).toEqual({ idle: "Written by you", plus: "Made from your material, or written by you" });
    // The Writer: every plan writes documents; the plans that edit spreadsheets and slides, and those
    // with suggestions, say so, each by the backend's own rule.
    const ladder = capabilities({
      tiers: {
        ...capabilities().tiers,
        idle: matrix({ writer: "document", writer_drafting: false }),
        pro: matrix({ writer: "document", writer_drafting: true }),
        max: matrix({ writer: "high_throughput", writer_drafting: false }),
      },
    });
    expect(
      comparisonRows(intlFor("en"), ladder, ["idle", "plus", "pro", "max"], "plus").find(
        (row) => row.id === "writer",
      ),
    ).toEqual({
      id: "writer",
      label: "Writer",
      values: {
        idle: "Your documents",
        plus: "Your documents, spreadsheets and slides, with changes Eulen suggests for you to accept",
        pro: "Your documents, with changes Eulen suggests for you to accept",
        max: "Your documents, spreadsheets and slides",
      },
    });
    const arabic = comparisonRows(intlFor("ar"), caps, ["plus", "pro", "max"], "plus");
    expect(arabic[0]?.values["pro"]).toBe("٤ أضعاف رصيد خطة Plus");
    expect(arabic[0]?.values["max"]).toBe("٦ أضعاف رصيد خطة Plus");
  });

  it("leaves out a row it cannot say for every plan, never showing a gap", () => {
    const withoutRuns = capabilities({ deep_research_runs_per_5d: null, tier_limits: null });
    const ids = comparisonRows(intlFor("en"), withoutRuns, ["plus", "pro", "max"], "plus").map(
      (row) => row.id,
    );
    // The usage allowance is the founders' positioning, not the windows: it stays without them.
    expect(ids).toEqual([
      "allowance",
      "thinking",
      "council",
      "tasks",
      "busy",
      "cards",
      "dashboard",
      "recap",
      "writer",
    ]);
    // A Dashboard rung this app has no words for: no row.
    const unknownRung = capabilities({
      tiers: { ...capabilities().tiers, pro: matrix({ dashboard: "premium" }) },
    });
    expect(
      comparisonRows(intlFor("en"), unknownRung, ["plus", "pro"], "plus").find(
        (row) => row.id === "dashboard",
      ),
    ).toBeUndefined();
    const unknownLevel = capabilities({
      tiers: { ...capabilities().tiers, pro: matrix({ reasoning_levels: ["none", "ultra"] }) },
    });
    const rows = comparisonRows(intlFor("en"), unknownLevel, ["plus", "pro"], "plus");
    expect(rows.find((row) => row.id === "thinking")).toBeUndefined();
    // A backend that has not published flashcards for every plan: unknown, so no row (P6).
    const unpublished = capabilities({
      tiers: { ...capabilities().tiers, pro: matrix({ card_generation: undefined }) },
    });
    expect(
      comparisonRows(intlFor("en"), unpublished, ["plus", "pro", "max"], "plus").find(
        (row) => row.id === "cards",
      ),
    ).toBeUndefined();
    const noDrafting = capabilities({
      tiers: { ...capabilities().tiers, max: matrix({ writer_drafting: undefined }) },
    });
    expect(
      comparisonRows(intlFor("en"), noDrafting, ["plus", "max"], "plus").find(
        (row) => row.id === "writer",
      ),
    ).toBeUndefined();
    const arabic = comparisonRows(intlFor("ar"), capabilities(), ["plus", "pro", "max"], "plus");
    expect(arabic.find((row) => row.id === "writer")?.values["plus"]).toBe(
      "مستنداتك وجداول بياناتك وشرائحك، مع تعديلات يقترحها Eulen لتقبلها",
    );
    expect(arabic.find((row) => row.id === "cards")).toMatchObject({
      label: "البطاقات والاختبارات",
      values: {
        plus: "تُصنع من موادك، أو تكتبها بنفسك",
        pro: "تُصنع من موادك، أو تكتبها بنفسك",
        max: "تُصنع من موادك، أو تكتبها بنفسك",
      },
    });
  });
});

describe("standing", () => {
  it("reads a plan given free as held, neither Idle nor paid for", () => {
    const granted = capabilities({ tier: "pro", held_tier: "pro", status: "granted" });
    expect(standingOf(granted)).toBe("granted");
    const until = capabilities({
      tier: "pro",
      held_tier: "pro",
      status: "granted",
      account: { ...granted.account, payer: "grant", current_period_end: "2027-01-29T12:00:00Z" },
    });
    expect(grantedLine(intlFor("en"), granted)).toBe("You have Pro free of charge.");
    expect(grantedLine(intlFor("en"), until)).toBe(
      "You have Pro free of charge until January 29, 2027. Everything you made is kept after that.",
    );
    expect(grantedLine(intlFor("ar"), until)).toMatch(/مجانًا حتى .*٢٠٢٧/u);
  });

  it("reads idle, paused, paying and an institution's plan from what the backend reports", () => {
    expect(standingOf(capabilities())).toBe("idle");
    expect(standingOf(capabilities({ tier: "plus", held_tier: "plus" }))).toBe("paying");
    expect(standingOf(capabilities({ tier: "pro", held_tier: "pro", status: "past_due" }))).toBe(
      "paying",
    );
    expect(
      standingOf(capabilities({ tier: "idle", held_tier: "pro", status: "paused", dormant: true })),
    ).toBe("paused");
    expect(
      standingOf(capabilities({ tier: "pro", held_tier: "pro", status: "institutional" })),
    ).toBe("institutional");
  });
});

describe("words", () => {
  it("names a limit's reset by time today, and by day and time otherwise (D4)", () => {
    const intl = intlFor("en");
    const now = new Date(2026, 11, 7, 9, 0);
    expect(resetTime(intl, new Date(2026, 11, 7, 16, 20), now)).toBe("4:20 PM");
    expect(resetTime(intl, new Date(2026, 11, 10, 16, 20), now)).toBe("Dec 10, 2026, 4:20 PM");
    expect(resetTime(intlFor("ar"), new Date(2026, 11, 7, 16, 20), now)).toMatch(/٤:٢٠/u);
  });

  it("prefers the backend's words for a refusal, and never shows a code", () => {
    const intl = intlFor("en");
    const withMessage = new ApiError("409", {
      kind: "http",
      status: 409,
      code: "already_subscribed",
      serverMessage: "You're already subscribed.",
      serverMessageLanguage: "en",
      correlationId: "ref-1",
      retryable: false,
    });
    expect(refusalOf(withMessage, intl)).toEqual({
      message: "You're already subscribed.",
      language: "en",
      reference: "ref-1",
    });
    const bare = new ApiError("503", {
      kind: "http",
      status: 503,
      code: "billing_unavailable",
      retryable: true,
    });
    expect(refusalOf(bare, intl).message).toBe(
      "Payment isn’t available right now. Nothing was charged. Try again shortly.",
    );
  });
});

describe("the block handed back after buying credits (doc 21 §8.3)", () => {
  it("is handed to its own draft, survives a doubled initializer, then is gone", () => {
    vi.useFakeTimers();
    try {
      const block = {
        code: "window_exhausted",
        pool: "general" as const,
        resetAt: null,
        message: "Out",
        draftKey: "thread-1",
        overageCredits: "10",
      };
      setRestoredBlock(block);
      expect(takeRestoredBlock("other", 0)).toBeNull();
      expect(takeRestoredBlock("thread-1", 0)).toEqual(block);
      expect(takeRestoredBlock("thread-1", 500)).toEqual(block);
      expect(takeRestoredBlock("thread-1", 5000)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
