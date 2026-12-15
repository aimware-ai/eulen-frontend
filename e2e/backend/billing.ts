import { spawnSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { API, apiGet, LINK, repeatableFetch, type Session } from "./backend";

/**
 * Plans and billing against the real backend (21-plans-usage-billing-architecture.md §16.3): the Stripe
 * stand-in's control (`e2e/backend-stack/stripe/server.mjs`), what the backend stores about a plan, read
 * through its own API, and the operator surface that provisions institutions. Everything here is the
 * real backend's answer; only Stripe is the stand-in.
 */

/** The Stripe stand-in's API and control (`compose.yaml`, `stripe`). */
export const STRIPE = "http://127.0.0.1:12111";
/** Its payment page, behind the stack's TLS edge (`stripe-edge`). */
export const PAYMENT_PAGE = "https://localhost:12443";

const stackEnv = readFileSync(new URL("../backend-stack/.env", import.meta.url), "utf8");
const adminSecret = /^ADMIN_API_SECRET=(.+)$/m.exec(stackEnv)?.[1];

async function control(path: string, body?: unknown): Promise<unknown> {
  const response = await repeatableFetch(`${STRIPE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
  return response.json();
}

export interface Behaviour {
  /** How long after paying the stand-in sends Stripe's events. */
  webhookDelayMs?: number;
  /** `false` holds the events until `deliverHeld`. */
  deliver?: boolean;
  firstPayment?: "paid" | "incomplete_then_active" | "incomplete_then_expired";
  /** A plan change made on the billing portal, sent `delayMs` after the student returns from it. */
  portalChange?: { price: string; delayMs: number } | null;
}

const stateSchema = z.object({
  sessions: z.array(
    z.object({
      id: z.string(),
      mode: z.string(),
      status: z.string(),
      paymentStatus: z.string(),
      idempotencyKey: z.string().nullable(),
      cancelled: z.boolean(),
      price: z.string().nullable(),
      customer: z.string().nullable(),
      subscription: z.string().nullable(),
    }),
  ),
  subscriptions: z.array(z.object({ id: z.string(), status: z.string(), price: z.string() })),
  customers: z.array(z.object({ id: z.string(), defaultPaymentMethod: z.string().nullable() })),
  deliveries: z.array(
    z.object({ type: z.string(), status: z.union([z.number(), z.string()]).nullable() }),
  ),
  held: z.array(z.string()),
  keys: z.array(
    z.object({
      key: z.string(),
      route: z.string(),
      status: z.number().nullable(),
      requests: z.number(),
      replays: z.number(),
      objectId: z.string().nullable(),
    }),
  ),
});
export type StandInState = z.output<typeof stateSchema>;

/** The Stripe stand-in, as the tests drive and read it. */
export const standIn = {
  /** How the account's payments go at the stand-in (`server.mjs`, `POST /_double/accounts/:user`). */
  async behave(session: Session, behaviour: Behaviour): Promise<void> {
    await control(`/_double/accounts/${session.accountId}`, behaviour);
  },
  /** Everything the stand-in holds for the account: sessions, subscriptions, deliveries, keys. */
  async state(session: Session): Promise<StandInState> {
    return stateSchema.parse(await control(`/_double/state?user=${session.accountId}`));
  },
  /** Sends the account's held events, now. */
  async deliverHeld(session: Session): Promise<string[]> {
    const { sent } = z
      .object({ sent: z.array(z.string()) })
      .parse(await control("/_double/deliver", { user: session.accountId }));
    return sent;
  },
  /** Sends what Stripe would announce about a change to the account's latest subscription. */
  async announce(
    session: Session,
    change: { type: string; status?: string; price?: string; delayMs?: number },
  ): Promise<void> {
    await control("/_double/events", { user: session.accountId, ...change });
  },
  /** What "Pay" does on the page, without a browser. */
  async pay(sessionId: string): Promise<void> {
    await control(`/_double/sessions/${sessionId}/pay`, {});
  },
  /** Stripe answers `route` with its `api_error` at `status`, or normally again with `null`. */
  async fail(route: string, status: number | null): Promise<void> {
    await control("/_double/fail", { route, status });
  },
  /** Whether Stripe sells the prices, returns them archived, or cannot be reached for them. */
  async prices(mode: "sold" | "archived" | "unreachable"): Promise<void> {
    await control("/_double/prices", { mode });
  },
  async reset(): Promise<void> {
    await control("/_double/reset", {});
  },
};

/** The answer to the next `method path` request through the page's link is lost (`api-link.mjs`). */
export async function loseNextAnswer(method: string, path: string): Promise<void> {
  const response = await fetch(
    `${LINK}/__e2e/lose-answer?method=${method}&path=${encodeURIComponent(path)}`,
    { method: "POST" },
  );
  expect(response.status).toBe(200);
}

/** The answers the link has lost so far. */
export async function lostAnswers(): Promise<{ method: string; path: string; status: number }[]> {
  const response = await fetch(`${LINK}/__e2e/lost`);
  return z
    .object({
      lost: z.array(z.object({ method: z.string(), path: z.string(), status: z.number() })),
    })
    .parse(await response.json()).lost;
}

const capabilitiesSchema = z.object({
  tier: z.string(),
  held_tier: z.string(),
  status: z.string(),
  dormant: z.boolean(),
  plans: z.array(z.object({ tier: z.string(), interval: z.string(), amount: z.string() })),
  account: z
    .object({
      interval: z.string().nullable(),
      current_period_end: z.string().nullable(),
      ends_at_period_end: z.boolean().nullable(),
      payer: z.string(),
      institution_name: z.string().nullable(),
      has_billing_account: z.boolean(),
    })
    .nullable(),
});
export type StoredPlan = z.output<typeof capabilitiesSchema>;

/** The plan as the backend stores it now (`GET /v1/capabilities`). */
export async function storedPlan(session: Session): Promise<StoredPlan> {
  return capabilitiesSchema.parse(await apiGet(session, "/v1/capabilities"));
}

const usageSchema = z.object({
  overage_credits: z.string(),
  general: z.object({ remaining_5h: z.string() }),
});

/** The allowance and extra credits as the backend reports them (`GET /v1/usage`). */
export async function storedUsage(session: Session) {
  return usageSchema.parse(await apiGet(session, "/v1/usage"));
}

const seatFallbackSchema = z.object({
  available: z.boolean(),
  consented: z.boolean(),
  card_on_file: z.boolean().nullable().optional(),
});

export async function storedSeatFallback(session: Session) {
  return seatFallbackSchema.parse(await apiGet(session, "/v1/billing/seat-fallback"));
}

/** A request to the backend's API as `session`'s student, outside the page; the raw response. */
export function apiCall(
  session: Session,
  method: string,
  path: string,
  init: { body?: unknown; headers?: Record<string, string> } = {},
): Promise<Response> {
  return repeatableFetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
}

/** Waits until the backend stores the plan `expected` says. */
export async function waitForPlan(
  session: Session,
  expected: (plan: StoredPlan) => boolean,
  timeout = 30_000,
): Promise<StoredPlan> {
  await expect.poll(async () => expected(await storedPlan(session)), { timeout }).toBe(true);
  return storedPlan(session);
}

/**
 * Puts the student on a plan the way a student gets one: a checkout opened through the backend, paid at
 * the stand-in, and Stripe's events processed by the backend's worker. Returns the subscription's id.
 */
export async function subscribe(
  session: Session,
  tier: "plus" | "pro" | "max",
  interval: "month" | "year",
): Promise<string> {
  const response = await apiCall(session, "POST", "/v1/billing/checkout", {
    body: { tier, interval },
    headers: { "Idempotency-Key": randomUUID() },
  });
  expect(response.status, await response.clone().text()).toBe(200);
  const { checkout_url: url } = z.object({ checkout_url: z.string() }).parse(await response.json());
  const sessionId = url.split("/").at(-1) ?? "";
  await standIn.pay(sessionId);
  await waitForPlan(session, (plan) => plan.tier === tier && plan.status === "active");
  const subscription = (await standIn.state(session)).subscriptions.at(-1);
  if (subscription === undefined) throw new Error("The stand-in made no subscription");
  return subscription.id;
}

/**
 * Spends the student's 5-hour window of messages through the backend's own admission
 * (`e2e/backend-stack/drain.py`), so their next message is refused `window_exhausted` — when
 * `auto_resume` is off; on, the backend's default, it waits for the window instead.
 */
export function spendWindow(session: Session): void {
  const compose = fileURLToPath(new URL("../backend-stack/compose.yaml", import.meta.url));
  const script = readFileSync(new URL("../backend-stack/drain.py", import.meta.url));
  const result = spawnSync(
    "docker",
    ["compose", "-f", compose, "exec", "-T", "backend-api", "python", "-", session.accountId],
    { input: script, encoding: "utf8" },
  );
  expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
}

/**
 * A signed request to the backend's operator surface (`/internal/v1/admin`, eulen-backend
 * `eulen/security/signed_requests.py`): HMAC-SHA256 over the timestamp, the method and path, and the
 * raw body, with the stack's operator secret.
 */
async function operator(method: string, path: string, body: unknown): Promise<unknown> {
  if (adminSecret === undefined)
    throw new Error("Start the stack with `node e2e/backend-stack/up.mjs`");
  const raw = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", adminSecret)
    .update(`${timestamp}.${method} ${path}.${raw}`)
    .digest("hex");
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Eulen-Admin-Signature": `t=${timestamp},v1=${signature}`,
    },
    body: raw,
  });
  expect(response.status, await response.clone().text()).toBe(200);
  return response.json();
}

/**
 * An institution with paid seats, provisioned as an operator does after a deal closes; its activation
 * keys come back once, here.
 */
export async function provisionInstitution(
  tier: "plus" | "pro" | "max",
  seats: number,
): Promise<{ id: string; name: string; keys: string[] }> {
  const name = `E2E University ${randomUUID().slice(0, 8)}`;
  const paidThrough = new Date(Date.now() + 300 * 24 * 60 * 60 * 1000).toISOString();
  const answer = z.object({ institution_id: z.uuid(), activation_keys: z.array(z.string()) }).parse(
    await operator("POST", "/internal/v1/admin/institutions", {
      name,
      tier,
      seats,
      paid_through: paidThrough,
      operator: "eulen-frontend e2e",
      evidence: "A test institution for the real-backend plans tests.",
    }),
  );
  return { id: answer.institution_id, name, keys: answer.activation_keys };
}

/** Designates the institution's one admin by their sign-in address, as an operator does (B4). */
export async function designateAdmin(institutionId: string, email: string): Promise<void> {
  await operator("PUT", `/internal/v1/admin/institutions/${institutionId}/admin`, {
    email,
    operator: "eulen-frontend e2e",
    evidence: "The test institution's administrator, for the real-backend institution tests.",
  });
}

/** Lapses the institution, as an operator does when its renewal is late (§32.100). */
export async function lapseInstitution(institutionId: string): Promise<void> {
  await operator("POST", `/internal/v1/admin/institutions/${institutionId}/lapse`, {
    operator: "eulen-frontend e2e",
    evidence: "A late renewal, for the real-backend institution tests.",
  });
}

/** Renews the institution to a new term end, reinstating it if it had lapsed (§32.100). */
export async function renewInstitution(institutionId: string, paidThrough: Date): Promise<void> {
  await operator("POST", `/internal/v1/admin/institutions/${institutionId}/renew`, {
    paid_through: paidThrough.toISOString(),
    operator: "eulen-frontend e2e",
    evidence: "A renewal, for the real-backend institution tests.",
  });
}

/** Redeems an activation key through the API, outside the page. */
export async function redeem(session: Session, key: string): Promise<void> {
  const response = await apiCall(session, "POST", "/v1/billing/redeem-key", { body: { key } });
  expect(response.status, await response.clone().text()).toBe(200);
}
