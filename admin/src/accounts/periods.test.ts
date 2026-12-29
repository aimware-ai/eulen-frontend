import { describe, expect, it } from "vitest";
import { accountSchema, type Account, type Transition } from "../lib/schemas";
import { aheadOf, periodsOf, reachOf, stretchesOf } from "./periods";

const NOW = new Date("2026-12-29T12:00:00Z");
const OPENED = "2026-01-10T09:00:00Z";
const turn = (
  at: string,
  from: string,
  to: string,
  status: string,
  reason: string,
): Transition => ({
  at,
  from_tier: from,
  to_tier: to,
  to_status: status,
  reason,
});

const window = { capacity_5h: "0", capacity_5d: "0", remaining_5h: "0", remaining_5d: "0" };
function account(
  plan: Record<string, unknown>,
  grant: Record<string, unknown> | null = null,
): Account {
  return accountSchema.parse({
    account: {
      user_id: "1",
      email: "sara@students.example",
      display_name: null,
      created_at: OPENED,
      suspended_at: null,
      closed_at: null,
      deleted_at: null,
      email_verified_at: OPENED,
      role: "student",
      preferred_language: "en",
    },
    plan: {
      tier: "pro",
      status: "active",
      payer: "card",
      billing_interval: "month",
      current_period_end: "2027-01-10T09:00:00Z",
      ends_at_period_end: false,
      institution_id: null,
      institution_name: null,
      ...plan,
    },
    grant: grant && {
      grant_id: "g",
      tier: "pro",
      expires_at: null,
      granted_by: "nour@staff.example",
      reason: "A thank-you.",
      granted_at: OPENED,
      ...grant,
    },
    usage: { general: window, web_search: window, overage_credits: "0", free_allowance: null },
    plan_history: [],
    grants: [],
    renewal_stops: [],
  });
}

describe("periodsOf", () => {
  it("is one stretch of Idle for an account that never had a plan", () => {
    expect(periodsOf([], OPENED, NOW)).toEqual([
      expect.objectContaining({ tier: "idle", from: new Date(OPENED), to: NOW, paused: false }),
    ]);
  });

  it("runs each change to the next, from the newest-first history the API gives", () => {
    const periods = periodsOf(
      [
        turn("2026-08-01T00:00:00Z", "pro", "pro", "paused", "payment_failed"),
        turn("2026-03-01T00:00:00Z", "idle", "pro", "active", "checkout"),
      ],
      OPENED,
      NOW,
    );
    expect(periods.map(({ tier, held, paused }) => [tier, held, paused])).toEqual([
      ["idle", "idle", false],
      ["pro", "pro", false],
      // Paused, they have what Idle has, and still hold Pro.
      ["idle", "pro", true],
    ]);
    expect(periods[1]?.to).toEqual(periods[2]?.from);
    expect(periods[2]?.to).toEqual(NOW);
  });
});

describe("aheadOf", () => {
  it("tells an end from a renewal, and a plan with no end from both", () => {
    expect(aheadOf(account({}))).toMatchObject({ ends: false });
    expect(aheadOf(account({ ends_at_period_end: true }))).toMatchObject({ ends: true });
    expect(aheadOf(account({ payer: "institution" }))).toMatchObject({ ends: true });
    const granted = { status: "granted", payer: "grant", current_period_end: null };
    expect(aheadOf(account(granted, {}))).toEqual({ tier: "pro", at: null, ends: false });
    expect(aheadOf(account(granted, { expires_at: "2027-02-01T00:00:00Z" }))).toEqual({
      tier: "pro",
      at: new Date("2027-02-01T00:00:00Z"),
      ends: true,
    });
  });

  it("has nothing ahead of Idle, or of a paused plan", () => {
    expect(aheadOf(account({ tier: "idle", payer: "none" }))).toBeNull();
    expect(aheadOf(account({ status: "paused", payer: "none" }))).toBeNull();
  });
});

describe("the line's room", () => {
  it("is filled exactly, each stretch wide enough to press, the latest kept when there are too many", () => {
    const history = Array.from({ length: 12 }, (_, index) =>
      turn(
        `2026-${String(12 - index).padStart(2, "0")}-15T00:00:00Z`,
        "idle",
        "plus",
        "active",
        "renewal",
      ),
    );
    const stretches = stretchesOf(periodsOf(history, OPENED, NOW), 300, 44);
    expect(stretches).toHaveLength(6);
    expect(stretches.at(-1)?.to).toEqual(NOW);
    expect(Math.min(...stretches.map(({ width }) => width))).toBeGreaterThanOrEqual(44);
    expect(stretches.reduce((sum, { width }) => sum + width, 0)).toBeCloseTo(300);
  });

  it("puts a later day further along, and never past its end", () => {
    const month = reachOf(new Date("2027-01-29T00:00:00Z"), NOW);
    const year = reachOf(new Date("2027-12-29T00:00:00Z"), NOW);
    expect(month).toBeGreaterThan(0);
    expect(year).toBeGreaterThan(month);
    expect(reachOf(new Date("2099-01-01T00:00:00Z"), NOW)).toBeLessThanOrEqual(1);
  });
});
