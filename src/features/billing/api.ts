import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Eulen's billing routes, as `eulen-backend` serves them (`eulen/billing/router.py`;
 * 21-plans-usage-billing-architecture.md §7.2). Every rule is the backend's: the client sends the
 * student's choice, opens the page the backend names, and shows the backend's refusals in its own words.
 */

/**
 * A payment page's address: absolute and `https:` only. The backend is trusted to name the host (a list
 * here would break the day a custom payment domain is configured), but a `javascript:` or `data:` value
 * must never reach `location` (doc 21 §7.2).
 */
const paymentUrl = z.url({ protocol: /^https$/ });

const checkoutSchema = z.object({ checkout_url: paymentUrl });
const portalSchema = z.object({ portal_url: paymentUrl });

/** `RedeemResponse`: the plan an activation key put the student on. */
const redeemSchema = z.object({
  tier: z.string(),
  institution_name: z.string(),
  paid_through: z.string(),
});
export type Redemption = z.output<typeof redeemSchema>;

/**
 * `SeatFallbackResponse`: whether the student's own card may keep their institution's plan, and the
 * exact words they would agree to, served in the account's language with its digits.
 */
const seatFallbackSchema = z.object({
  available: z.boolean(),
  consented: z.boolean(),
  wording: z.string().nullable(),
  wording_version: z.string().nullable(),
  price: z.string().nullable(),
  /** Whether a card is saved for it; null where it is not offered or could not be read (G4). */
  card_on_file: z.boolean().nullable().default(null),
});
export type SeatFallback = z.output<typeof seatFallbackSchema>;

const consentSchema = z.object({
  consented: z.boolean(),
  /** A page to save a card on, or null when one is on file already. */
  setup_url: paymentUrl.nullable(),
});

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

/** Opens a checkout for a plan. The key makes a repeat of this one request the same checkout. */
export async function startCheckout(
  client: ApiClient,
  choice: { tier: string; interval: string },
  idempotencyKey: string,
): Promise<string> {
  const answer = await client.request({
    method: "POST",
    path: "/v1/billing/checkout",
    body: choice,
    schema: checkoutSchema,
    idempotencyKey,
  });
  return answer.checkout_url;
}

/** Opens a checkout for extra credits, offered only at the moment of a block. */
export async function startOverage(client: ApiClient, idempotencyKey: string): Promise<string> {
  const answer = await client.request({
    method: "POST",
    path: "/v1/billing/overage",
    schema: checkoutSchema,
    idempotencyKey,
  });
  return answer.checkout_url;
}

/**
 * Opens the billing settings (Stripe's portal): change the plan, update the card, cancel. `cancel` opens
 * the cancellation itself, the one way to end a plan that is owed for: the settings offer it only once
 * the bill is paid.
 */
export async function openBillingSettings(client: ApiClient, action?: "cancel"): Promise<string> {
  const answer = await client.request({
    method: "POST",
    path: action === undefined ? "/v1/billing/portal" : `/v1/billing/portal?action=${action}`,
    schema: portalSchema,
  });
  return answer.portal_url;
}

/** Redeems an activation key. Never retried on an unknown outcome: the caller reads the plan instead. */
export function redeemKey(client: ApiClient, key: string): Promise<Redemption> {
  return client.request({
    method: "POST",
    path: "/v1/billing/redeem-key",
    body: { key },
    schema: redeemSchema,
  });
}

export function fetchSeatFallback(client: ApiClient, signal?: AbortSignal): Promise<SeatFallback> {
  return client.request({
    method: "GET",
    path: "/v1/billing/seat-fallback",
    schema: seatFallbackSchema,
    ...withSignal(signal),
  });
}

/** Agrees to the wording that was shown, by its version. */
export function consentToSeatFallback(
  client: ApiClient,
  wordingVersion: string,
): Promise<z.output<typeof consentSchema>> {
  return client.request({
    method: "POST",
    path: "/v1/billing/seat-fallback",
    body: { wording_version: wordingVersion },
    schema: consentSchema,
  });
}

/** Turns the fallback card off: always allowed. */
export async function withdrawSeatFallback(client: ApiClient): Promise<void> {
  await client.request({
    method: "DELETE",
    path: "/v1/billing/seat-fallback",
    schema: z.undefined(),
  });
}
