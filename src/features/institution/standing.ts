import type { InstitutionSeats, InstitutionUsage, SeatUsage } from "./api";

/**
 * What the admin's page says about the plan's standing (36-institution.md §5), read from what the
 * backend reports and nothing else:
 * - `ended`: the term's end (`paid_through`) has passed, so every seat has ended, lapsed or not;
 * - `lapsed`: an operator lapsed it; seats already activated run to the term's end;
 * - `active`: neither.
 */
export type Standing = "active" | "lapsed" | "ended";

export function standingOf(seats: InstitutionSeats, now: Date): Standing {
  if (seats.paid_through !== null && new Date(seats.paid_through).getTime() <= now.getTime()) {
    return "ended";
  }
  return seats.status === "lapsed" ? "lapsed" : "active";
}

/** One seat in use, with its use where it was read. */
export interface HolderRow {
  seatId: string;
  email: string;
  redeemedAt: string | null;
  /** Null where the use could not be read (the page then hides its columns). */
  usage: Pick<SeatUsage, "actions" | "credits_spent"> | null;
}

/**
 * The seats in use, joined to their use by seat. A seat with no holder is not a row (I11): the Split Bar
 * counts it. A holder the use does not list (it was read before they activated) has no use yet, which
 * is zero, not unknown, only when the use was read at all.
 */
export function holderRows(
  seats: InstitutionSeats,
  usage: InstitutionUsage | undefined,
): HolderRow[] {
  const bySeat = new Map(usage?.seats.map((row) => [row.seat_id, row]));
  return seats.seats.flatMap((seat) => {
    if (seat.status !== "redeemed" || seat.holder_email === null) return [];
    const used = bySeat.get(seat.seat_id);
    return [
      {
        seatId: seat.seat_id,
        email: seat.holder_email,
        redeemedAt: seat.redeemed_at,
        usage:
          usage === undefined
            ? null
            : { actions: used?.actions ?? 0, credits_spent: used?.credits_spent ?? "0" },
      },
    ];
  });
}
