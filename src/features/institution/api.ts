import type { ApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";

/**
 * The institution's admin reads, as `eulen-backend` serves them (`eulen/accounts/institution_admin.py`:
 * `SeatsResponse`, `UsageResponse`; 36-institution.md §4). Both answer `not_entitled` to any account but
 * the institution's one designated admin. Enums the backend may grow are read as strings; decimals
 * arrive as strings and are never added up here (the backend sends the totals).
 */

const seatSchema = z.object({
  seat_id: z.uuid(),
  /** `available` or `redeemed`. */
  status: z.string(),
  holder_user_id: z.uuid().nullable(),
  /** The address the holder signs in with; null on a seat nobody has activated. */
  holder_email: z.string().nullable(),
  redeemed_at: z.iso.datetime({ offset: true }).nullable(),
});
export type Seat = z.output<typeof seatSchema>;

const seatsSchema = z.object({
  institution_id: z.uuid(),
  institution_name: z.string(),
  /** The plan every seat is on: `plus`, `pro` or `max`. */
  tier: z.string(),
  /** `active` or `lapsed`: only an operator moves it. */
  status: z.string(),
  /** The latest seat's term end: when the plan stops unless it is renewed. */
  paid_through: z.iso.datetime({ offset: true }).nullable(),
  seats_purchased: z.number().int().nonnegative(),
  seats_redeemed: z.number().int().nonnegative(),
  seats: z.array(seatSchema),
});
export type InstitutionSeats = z.output<typeof seatsSchema>;

const seatUsageSchema = z.object({
  seat_id: z.uuid(),
  user_id: z.uuid(),
  email: z.string(),
  /** Metered actions on the seat, from its activation to its term end. */
  actions: z.number().int().nonnegative(),
  /** Settled credits on the seat, a decimal string; never the student's own extra credits. */
  credits_spent: z.string(),
});
export type SeatUsage = z.output<typeof seatUsageSchema>;

const usageSchema = z.object({
  institution_id: z.uuid(),
  seats: z.array(seatUsageSchema),
  total_actions: z.number().int().nonnegative(),
  total_credits_spent: z.string(),
});
export type InstitutionUsage = z.output<typeof usageSchema>;

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

export function fetchSeats(client: ApiClient, signal?: AbortSignal): Promise<InstitutionSeats> {
  return client.request({
    method: "GET",
    path: "/v1/institution/seats",
    schema: seatsSchema,
    ...withSignal(signal),
  });
}

export function fetchUsage(client: ApiClient, signal?: AbortSignal): Promise<InstitutionUsage> {
  return client.request({
    method: "GET",
    path: "/v1/institution/usage",
    schema: usageSchema,
    ...withSignal(signal),
  });
}
