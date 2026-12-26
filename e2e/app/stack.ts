/// <reference lib="dom" />
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type BrowserContext, type Page, type Route } from "@playwright/test";
import { z } from "../../src/lib/api/zod";

/**
 * The stack these tests run against (`e2e/auth-server/compose.yaml`): this repository's production
 * image behind Caddy, the GoTrue release eulen-backend deploys, and a mail sink. The sign-in server is
 * real. The API answers from a stand-in here (`useApi`), because CI cannot run eulen-backend; with
 * `EULEN_E2E_API=real` the tests talk to a real eulen-backend on port 8000 instead.
 */
export const WEB = "http://localhost:8080";
export const AUTH = "http://localhost:9999";
export const MAIL = "http://localhost:8025";
export const API = "http://localhost:8000";
export const REAL_API = process.env["EULEN_E2E_API"] === "real";

const secret = /^GOTRUE_JWT_SECRET=(.+)$/m.exec(
  readFileSync(new URL("../auth-server/.env.generated", import.meta.url), "utf8"),
)?.[1];

function base64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** A short-lived admin token for the test server's admin API, signed with its generated secret. */
function adminToken(): string {
  if (secret === undefined)
    throw new Error("Run `node e2e/auth-server/keys.mjs` before the stack starts");
  const now = Math.floor(Date.now() / 1000);
  const body = `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ role: "service_role", iat: now, exp: now + 300 })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

export interface Account {
  email: string;
  password: string;
  id: string;
}

/** A fresh, unique address on the mail sink. */
export function newAddress(): string {
  return `student-${randomUUID()}@eulen.test`;
}

/** An account whose email is already confirmed, made through the server's admin API. */
export async function confirmedAccount(): Promise<Account> {
  const email = newAddress();
  const password = `pw-${randomUUID()}`;
  const response = await fetch(`${AUTH}/admin/users`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
  const user = z.object({ id: z.string() }).parse(await response.json());
  return { email, password, id: user.id };
}

const mailSummary = z.object({
  ID: z.string(),
  Subject: z.string(),
  To: z.array(z.object({ Address: z.string() })),
});

type MailSummary = z.output<typeof mailSummary>;

/** Every email to exactly `address`, newest first. */
async function mailTo(address: string): Promise<MailSummary[]> {
  const query = encodeURIComponent(`to:"${address}"`);
  const list = z
    .object({ messages: z.array(mailSummary) })
    .parse(await (await fetch(`${MAIL}/api/v1/search?query=${query}&limit=200`)).json());
  return list.messages.filter((message) => message.To.some((to) => to.Address === address));
}

/** The newest email to `address` whose subject contains `subject`, waiting for it to arrive. */
async function newestMail(address: string, subject: string): Promise<{ text: string }> {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        id = (await mailTo(address)).find((message) => message.Subject.includes(subject))?.ID;
        return id !== undefined;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  const message = z
    .object({ Text: z.string() })
    .parse(await (await fetch(`${MAIL}/api/v1/message/${id ?? ""}`)).json());
  return { text: message.Text };
}

/** How many emails `address` has received. */
export async function mailCount(address: string): Promise<number> {
  return (await mailTo(address)).length;
}

/** The link in the newest email to `address` with `subject`: the sign-in server's own /verify link. */
export async function mailedLink(address: string, subject: string): Promise<string> {
  const { text } = await newestMail(address, subject);
  const link = /\(\s*(http:\/\/localhost:9999\/verify\?[^)\s]+)\s*\)/.exec(text)?.[1];
  if (link === undefined) throw new Error(`No link in: ${text}`);
  return link;
}

/** The one-time code in the newest email to `address` with `subject` (the sign-in server's digits). */
export async function mailedCode(address: string, subject: string): Promise<string> {
  const { text } = await newestMail(address, subject);
  const code = /\b(\d{6,10})\b/.exec(text)?.[1];
  if (code === undefined) throw new Error(`No code in: ${text}`);
  return code;
}

/** The claims of an access token, read without checking it (the test only needs who it names). */
export function claims(token: string) {
  const payload = token.split(".")[1] ?? "";
  return z
    .object({ sub: z.string(), email: z.string(), email_verified: z.boolean().optional() })
    .parse(JSON.parse(Buffer.from(payload, "base64url").toString()));
}

/** The account as `GET /v1/me` returns it (`eulen-backend` `MeResponse`). */
function me(token: string, preferences: Record<string, unknown>) {
  const { sub, email, email_verified: verified } = claims(token);
  return {
    id: sub,
    email,
    email_verified: verified ?? false,
    role: "student",
    display_name: null,
    picture: null,
    picture_suspended: false,
    presence_mode: "automatic",
    residence: null,
    university: null,
    major: null,
    country: "JO",
    academic_year: null,
    profile_missing: [],
    preferred_language: "en",
    web_search_enabled: true,
    sounds_enabled: true,
    reduce_motion: false,
    auto_resume: true,
    reasoning_default: "low",
    council_reasoning_default: "low",
    timezone: null,
    created_at: "2026-12-04T10:00:00+00:00",
    ...preferences,
  };
}

export const CORS = {
  "Access-Control-Allow-Origin": WEB,
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, Idempotency-Key, If-Match, Last-Event-ID, X-Device-Signal, X-Turnstile-Token",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE",
  // As eulen-backend `eulen/security/headers.py` exposes them, the pagination headers included.
  "Access-Control-Expose-Headers":
    "X-Correlation-ID, Retry-After, Content-Language, Link, X-Next-Cursor",
};

export interface ApiDouble {
  /** Every request the API received, with its Authorization header. */
  requests: {
    method: string;
    path: string;
    authorization: string | null;
    idempotencyKey: string | null;
    deviceSignal: string | null;
    body: unknown;
  }[];
}

/** A spec's own answer for one request: a body (200), or a status, body and headers. */
export type ApiAnswer =
  | { status?: number; body?: unknown; headers?: Record<string, string> }
  | ((request: { body: unknown; count: number; query: URLSearchParams }) => {
      status?: number;
      body?: unknown;
      headers?: Record<string, string>;
    });

/** One pool of a new Idle student's allowance (`BudgetResponse`), untouched. */
function pool(name: string) {
  return {
    pool: name,
    remaining_5h: "18",
    remaining_5d: "80",
    capacity_5h: "18",
    capacity_5d: "80",
    fraction_remaining: "1",
    near: false,
  };
}

/** A request's JSON body, or null for none or one that is not JSON. */
function jsonBody(request: { postData(): string | null }): unknown {
  const text = request.postData();
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** One tier's entitlements (`CapabilityMatrix`), as eulen-backend's matrix has them. */
function matrix(overrides: Record<string, unknown> = {}) {
  return {
    reasoning_ceiling: "all",
    reasoning_levels: ["none", "low", "high", "max"],
    queue_priority: "priority",
    deep_research: "limited",
    council: false,
    agent_tasks: false,
    scheduled_tasks: false,
    study_groups: false,
    study_group_membership: true,
    weekly_recap: true,
    dashboard: "basic",
    writer: "structured",
    export: true,
    reference_manager_import: true,
    grounded_retrieval: true,
    card_sets: true,
    card_generation: true,
    ...overrides,
  };
}

const IDLE = matrix({
  reasoning_ceiling: "below_highest",
  reasoning_levels: ["none", "low"],
  queue_priority: "standard",
  deep_research: "none",
  study_group_membership: false,
  weekly_recap: false,
  dashboard: "none",
  writer: "document",
  card_generation: false,
});

/** Each tier's capacities (`PoolLimits`) at eulen-backend's default configuration. */
function limits(general: [string, string], webSearch: [string, string]) {
  return [
    { pool: "general", capacity_5h: general[0], capacity_5d: general[1] },
    { pool: "web_search", capacity_5h: webSearch[0], capacity_5d: webSearch[1] },
  ];
}

/**
 * What eulen-backend answers a new Idle student for `GET /v1/capabilities` (`CapabilitiesResponse`), with
 * the plans its pricing would list. A spec changes the plan by overriding this answer (`useApi`).
 */
export function idleCapabilities(overrides: Record<string, unknown> = {}) {
  return {
    tier: "idle",
    held_tier: "idle",
    status: "active",
    dormant: false,
    capabilities: IDLE,
    reasoning: { levels: ["none", "low", "high", "max"], default: "low" },
    limits: limits(["18", "80"], ["4", "12"]),
    costs: [],
    tiers: {
      idle: IDLE,
      plus: matrix(),
      pro: matrix(),
      max: matrix({
        queue_priority: "highest",
        deep_research: "full",
        council: true,
        agent_tasks: true,
        scheduled_tasks: true,
        study_groups: true,
        dashboard: "full",
        writer: "high_throughput",
      }),
    },
    plans: [
      {
        tier: "plus",
        interval: "month",
        amount: "9",
        currency: "usd",
        daily_equivalent: "0.30",
        monthly_equivalent: "9.00",
      },
      {
        tier: "plus",
        interval: "year",
        amount: "89",
        currency: "usd",
        daily_equivalent: "0.24",
        monthly_equivalent: "7.42",
      },
      {
        tier: "pro",
        interval: "month",
        amount: "19",
        currency: "usd",
        daily_equivalent: "0.63",
        monthly_equivalent: "19.00",
      },
      {
        tier: "pro",
        interval: "year",
        amount: "179",
        currency: "usd",
        daily_equivalent: "0.49",
        monthly_equivalent: "14.92",
      },
      {
        tier: "max",
        interval: "month",
        amount: "39",
        currency: "usd",
        daily_equivalent: "1.30",
        monthly_equivalent: "39.00",
      },
      {
        tier: "max",
        interval: "year",
        amount: "359",
        currency: "usd",
        daily_equivalent: "0.98",
        monthly_equivalent: "29.92",
      },
    ],
    default_interval: "year",
    tier_limits: {
      idle: limits(["18", "80"], ["4", "12"]),
      plus: limits(["88", "289"], ["14", "48"]),
      pro: limits(["200", "653"], ["28", "96"]),
      max: limits(["422", "1374"], ["58", "200"]),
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
  };
}

/** What eulen-backend answers a new Idle student for the workspace's reads (`GET` only). */
const WORKSPACE: Record<string, unknown> = {
  "/v1/threads": { threads: [], next_cursor: null },
  "/v1/capabilities": idleCapabilities(),
  "/v1/usage": {
    general: pool("general"),
    web_search: pool("web_search"),
    overage_credits: "0",
    free_allowance: { session_used: false },
  },
  "/v1/capabilities/attachments": {
    accepted: [{ mime: "application/pdf", extensions: [".pdf"], max_bytes: 25_000_000 }],
    max_per_message: 10,
  },
  "/v1/skills": { categories: [] },
  "/v1/study-groups": [],
  // Settings (23-settings-account.md): every category with its defaults, and what a picture may be.
  "/v1/notifications/preferences": [
    "streak_milestone",
    "study_reminder",
    "agent_task_result",
    "council_ready",
    "weekly_recap",
    "usage_window",
    "billing",
  ].map((category) => ({ category, in_app: true, email: true })),
  "/v1/capabilities/pictures": {
    accepted_types: ["image/jpeg", "image/png", "image/webp"],
    max_bytes: 10_000_000,
    min_side: 64,
    sizes: [96, 192, 384],
  },
  // Memory: a new student's, with nothing remembered yet, and the limit every plan has.
  "/v1/memories": { memories: [], limit: 200 },
};

/**
 * Answers the API for `context` as eulen-backend does for a new student: who they are (from their real
 * access token), no announcements, an empty presence snapshot, and the new chat's reads (no threads,
 * Idle's capabilities and an untouched allowance). Refuses a request without a bearer
 * token with a `401`, as the backend's auth dependency does. Does nothing with `EULEN_E2E_API=real`.
 */
export async function useApi(
  context: BrowserContext,
  preferences: Record<string, unknown> = {},
  /** Answers by `"METHOD /path"`, before the stand-in's own: how a spec sets a plan or a refusal. */
  answers: Record<string, ApiAnswer> = {},
  {
    challenge = false,
  }: {
    /**
     * As the backend does for a new account from a connection it is wary of: `GET /v1/me` is refused
     * `captcha_required` until it carries the security check's token (`X-Turnstile-Token`).
     */
    challenge?: boolean;
  } = {},
): Promise<ApiDouble> {
  const double: ApiDouble = { requests: [] };
  if (REAL_API) {
    // The real backend answers; the requests it receives are recorded the same way.
    // Its accounts are new ones, whose setup is `e2e/backend/onboarding.spec.ts`'s to test: here each is
    // read as already set up, and accepts the texts (55-consent.md), so these tests start on the workspace.
    await context.route(`${API}/v1/me`, async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      if (!response.ok()) return route.fulfill({ response });
      const account = z.record(z.string(), z.unknown()).parse(await response.json());
      const { consent } = z
        .object({ consent: z.object({ required: z.boolean(), version: z.string() }) })
        .parse(account);
      if (consent.required) {
        const recorded = await route.fetch({
          url: `${API}/v1/me/consent`,
          method: "POST",
          postData: {
            version: consent.version,
            language: "en",
            terms: true,
            privacy_policy: true,
            processing_abroad: true,
            adult: true,
          },
        });
        account["consent"] = await recorded.json();
      }
      return route.fulfill({ response, json: { ...account, profile_missing: [] } });
    });
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== API || request.method() === "OPTIONS") return;
      double.requests.push({
        method: request.method(),
        path: url.pathname,
        authorization: request.headers()["authorization"] ?? null,
        idempotencyKey: request.headers()["idempotency-key"] ?? null,
        deviceSignal: request.headers()["x-device-signal"] ?? null,
        body: jsonBody(request),
      });
    });
    return double;
  }
  const counts = new Map<string, number>();
  const saved: Record<string, unknown> = { ...preferences };
  let passed = false;
  await context.route(`${API}/**`, async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const authorization = request.headers()["authorization"] ?? null;
    const sent = jsonBody(request);
    double.requests.push({
      method: request.method(),
      path: url.pathname,
      authorization,
      idempotencyKey: request.headers()["idempotency-key"] ?? null,
      deviceSignal: request.headers()["x-device-signal"] ?? null,
      body: sent,
    });
    const token = authorization?.replace(/^Bearer /, "") ?? "";
    if (token === "") {
      await route.fulfill({
        status: 401,
        headers: { ...CORS, "Content-Type": "application/json", "X-Correlation-ID": "e2e" },
        body: JSON.stringify({ error: { code: "unauthenticated", message: null } }),
      });
      return;
    }
    const json = (body: unknown) =>
      route.fulfill({
        status: 200,
        headers: { ...CORS, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    if (challenge && !passed) {
      if (url.pathname === "/v1/me" && (request.headers()["x-turnstile-token"] ?? "") !== "") {
        passed = true;
      } else {
        return route.fulfill({
          status: 403,
          headers: { ...CORS, "Content-Type": "application/json", "X-Correlation-ID": "e2e" },
          body: JSON.stringify({ error: { code: "captcha_required", message: null } }),
        });
      }
    }
    const key = `${request.method()} ${url.pathname}`;
    const own = answers[key];
    if (own !== undefined) {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      const answer =
        typeof own === "function" ? own({ body: sent, count, query: url.searchParams }) : own;
      return route.fulfill({
        status: answer.status ?? 200,
        headers: {
          ...CORS,
          "Content-Type": "application/json",
          "X-Correlation-ID": "e2e-ref",
          ...answer.headers,
        },
        body: answer.body === undefined ? "" : JSON.stringify(answer.body),
      });
    }
    if (url.pathname === "/v1/me") return json(me(token, saved));
    if (url.pathname === "/v1/me/preferences") {
      Object.assign(saved, z.record(z.string(), z.unknown()).parse(request.postDataJSON()));
      return json(me(token, saved));
    }
    if (url.pathname === "/v1/me/profile") {
      Object.assign(saved, z.record(z.string(), z.unknown()).parse(request.postDataJSON()), {
        profile_missing: [],
      });
      return json({ me: me(token, saved), signals: [] });
    }
    if (url.pathname === "/v1/announcements") return json([]);
    if (request.method() === "GET" && url.pathname in WORKSPACE)
      return json(WORKSPACE[url.pathname]);
    if (url.pathname === "/v1/skills/match") return json({ skills: [] });
    if (url.pathname === "/v1/presence/stream") {
      return route.fulfill({
        status: 200,
        headers: { ...CORS, "Content-Type": "text/event-stream" },
        body: `event: presence_snapshot\nid: 1-0\ndata: ${JSON.stringify({ mode: "automatic", people: [], activity_interval_seconds: 60 })}\n\n`,
      });
    }
    if (url.pathname === "/v1/presence/activity") {
      return route.fulfill({ status: 204, headers: CORS });
    }
    return route.fulfill({
      status: 404,
      headers: { ...CORS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: { code: "not_found", message: null } }),
    });
  });
  return double;
}

/** The page's heading once signed in, on the new chat every sign-in lands on (W1). */
export const NEW_CHAT = /^New chat$/;

/**
 * The account control at the rail's foot (20-chat.md §5.1), named by who is signed in: the account
 * block's own button, beside which the block also holds the appearance and settings controls. The rail
 * is beside the content at the tests' desktop size.
 */
export function accountButton(page: Page) {
  return page.locator(".eulen-rail-account-button");
}

/**
 * The account control once its menu has loaded (it loads just after the workspace paints, and holds
 * its place, not yet pressable, until then).
 */
export async function readyAccountButton(page: Page) {
  const button = accountButton(page);
  await expect(button).toHaveAttribute("aria-haspopup", "menu");
  return button;
}

/** Signs in through the sign-in form, as a student does, and waits for the new chat. */
export async function signIn(page: Page, account: Account, path = "/sign-in"): Promise<void> {
  await page.goto(path);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT, { timeout: 30_000 });
}

/** The session this browser stores, as the sign-in library keeps it. */
export async function storedSession(
  page: Page,
): Promise<{ access_token: string; refresh_token: string; expires_at: number } | null> {
  const raw = await page.evaluate(() => window.localStorage.getItem("eulen.auth"));
  return raw === null
    ? null
    : z
        .object({ access_token: z.string(), refresh_token: z.string(), expires_at: z.number() })
        .parse(JSON.parse(raw));
}

/** Makes the stored access token look expired, so the next use refreshes it first. */
export async function expireStoredToken(page: Page): Promise<void> {
  await page.evaluate(() => {
    const raw = window.localStorage.getItem("eulen.auth");
    if (raw === null) throw new Error("No stored session");
    const session: unknown = JSON.parse(raw);
    if (typeof session !== "object" || session === null)
      throw new Error("The stored session is not an object");
    Reflect.set(session, "expires_at", Math.floor(Date.now() / 1000) - 10);
    window.localStorage.setItem("eulen.auth", JSON.stringify(session));
  });
}

/**
 * Expires the stored access token as the next page load begins, before the app reads it. The page open
 * now never holds the expired one, so a request of its own can't act on it before that load.
 */
export async function expireStoredTokenOnLoad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const raw = window.localStorage.getItem("eulen.auth");
    // Signed out, or a frame that isn't the app's.
    if (raw === null) return;
    const session: unknown = JSON.parse(raw);
    if (typeof session !== "object" || session === null)
      throw new Error("The stored session is not an object");
    Reflect.set(session, "expires_at", Math.floor(Date.now() / 1000) - 10);
    window.localStorage.setItem("eulen.auth", JSON.stringify(session));
  });
}
