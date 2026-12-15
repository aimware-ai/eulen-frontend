import { describe, expect, it } from "vitest";
import type { InstitutionSeats, InstitutionUsage } from "./api";
import { holderRows, standingOf } from "./standing";

const NOW = new Date("2026-12-10T09:00:00Z");

function seats(overrides: Partial<InstitutionSeats> = {}): InstitutionSeats {
  return {
    institution_id: "11111111-1111-4111-8111-111111111111",
    institution_name: "Northfield College",
    tier: "pro",
    status: "active",
    paid_through: "2027-09-01T00:00:00Z",
    seats_purchased: 3,
    seats_redeemed: 2,
    seats: [
      {
        seat_id: "a0000000-0000-4000-8000-000000000001",
        status: "redeemed",
        holder_user_id: "b0000000-0000-4000-8000-000000000001",
        holder_email: "lina@example.edu",
        redeemed_at: "2026-11-01T10:00:00Z",
      },
      {
        seat_id: "a0000000-0000-4000-8000-000000000002",
        status: "available",
        holder_user_id: null,
        holder_email: null,
        redeemed_at: null,
      },
      {
        seat_id: "a0000000-0000-4000-8000-000000000003",
        status: "redeemed",
        holder_user_id: "b0000000-0000-4000-8000-000000000003",
        holder_email: "omar@example.edu",
        redeemed_at: "2026-12-09T10:00:00Z",
      },
    ],
    ...overrides,
  };
}

const USAGE: InstitutionUsage = {
  institution_id: "11111111-1111-4111-8111-111111111111",
  seats: [
    {
      seat_id: "a0000000-0000-4000-8000-000000000001",
      user_id: "b0000000-0000-4000-8000-000000000001",
      email: "lina@example.edu",
      actions: 12,
      credits_spent: "4.5",
    },
  ],
  total_actions: 12,
  total_credits_spent: "4.5",
};

describe("standingOf", () => {
  it("is active while the term runs and no operator lapsed it", () => {
    expect(standingOf(seats(), NOW)).toBe("active");
  });

  it("is lapsed while the term still runs after a lapse", () => {
    expect(standingOf(seats({ status: "lapsed" }), NOW)).toBe("lapsed");
  });

  it("is ended once the term's end has passed, lapsed or not", () => {
    expect(standingOf(seats({ paid_through: "2026-12-10T09:00:00Z" }), NOW)).toBe("ended");
    expect(standingOf(seats({ status: "lapsed", paid_through: "2026-01-01T00:00:00Z" }), NOW)).toBe(
      "ended",
    );
  });

  it("reads a missing term as not ended", () => {
    expect(standingOf(seats({ paid_through: null }), NOW)).toBe("active");
  });
});

describe("holderRows", () => {
  it("lists only the seats in use, joined to their use by seat", () => {
    expect(holderRows(seats(), USAGE)).toEqual([
      {
        seatId: "a0000000-0000-4000-8000-000000000001",
        email: "lina@example.edu",
        redeemedAt: "2026-11-01T10:00:00Z",
        usage: { actions: 12, credits_spent: "4.5" },
      },
      {
        seatId: "a0000000-0000-4000-8000-000000000003",
        email: "omar@example.edu",
        redeemedAt: "2026-12-09T10:00:00Z",
        // Not in the use the backend sent: none yet, once the use was read at all.
        usage: { actions: 0, credits_spent: "0" },
      },
    ]);
  });

  it("leaves the use unknown, not zero, when it could not be read", () => {
    expect(holderRows(seats(), undefined).map((row) => row.usage)).toEqual([null, null]);
  });
});
