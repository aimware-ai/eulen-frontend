import type { BrowserContext } from "@playwright/test";
import type { z } from "../../src/lib/api/zod";
import type {
  accountSchema,
  announcementSchema,
  institutionDetailSchema,
  pictureSchema,
  standingSchema,
} from "../../admin/src/lib/schemas";

/**
 * The console's answers, in the shapes eulen-backend gives them (`eulen/console`, and the operator
 * surface it passes on), for looking at the admin's screens without a backend. Typed as what the admin
 * reads, so a field it starts to need is missed here at once.
 */

type AccountAnswer = z.input<typeof accountSchema>;
const NOUR = "nour@staff.example";
const DAY = 86_400_000;
/** So many days from today, as the API writes an instant. */
export const days = (count: number) => new Date(Date.now() + count * DAY).toISOString();

const window = (left: string) => ({
  capacity_5h: "200",
  capacity_5d: "653",
  remaining_5h: left,
  remaining_5d: "420",
});

function account(
  name: string | null,
  plan: Partial<AccountAnswer["plan"]> = {},
  rest: Partial<Omit<AccountAnswer, "account" | "plan">> & {
    account?: Partial<AccountAnswer["account"]>;
  } = {},
): AccountAnswer {
  const { account: own, ...others } = rest;
  return {
    account: {
      user_id: "one",
      email: "sara@students.example",
      display_name: name,
      created_at: days(-300),
      suspended_at: null,
      closed_at: null,
      deleted_at: null,
      email_verified_at: days(-300),
      role: "student",
      preferred_language: "ar",
      ...own,
    },
    plan: {
      tier: "idle",
      status: "active",
      payer: "none",
      billing_interval: null,
      current_period_end: null,
      ends_at_period_end: false,
      institution_id: null,
      institution_name: null,
      ...plan,
    },
    grant: null,
    usage: {
      general: window("50"),
      web_search: window("200"),
      overage_credits: "12",
      free_allowance: { session_used: false },
    },
    plan_history: [],
    grants: [],
    renewal_stops: [],
    ...others,
  };
}

const grant = {
  grant_id: "g1",
  tier: "pro",
  expires_at: days(60),
  granted_by: NOUR,
  reason: "Helps test the beta.",
  granted_at: days(-30),
} as const;

/** Each kind of account the page has its own words for. */
export const ACCOUNTS = {
  idle: account("Sara Haddad"),
  granted: account(
    "Sara Haddad",
    { tier: "pro", status: "granted", payer: "grant", current_period_end: grant.expires_at },
    {
      grant,
      grants: [{ ...grant, ended_at: null, end_cause: null, ended_by: null, end_reason: null }],
      plan_history: [
        {
          at: days(-30),
          from_tier: "idle",
          to_tier: "pro",
          to_status: "granted",
          reason: "granted",
        },
        {
          at: days(-120),
          from_tier: "plus",
          to_tier: "idle",
          to_status: "active",
          reason: "cancelled",
        },
        {
          at: days(-200),
          from_tier: "idle",
          to_tier: "plus",
          to_status: "active",
          reason: "checkout",
        },
      ],
    },
  ),
  card: account("Adam Saleh", {
    tier: "pro",
    payer: "card",
    billing_interval: "month",
    current_period_end: days(12),
  }),
  seat: account("لينا منصور", {
    tier: "plus",
    status: "institutional",
    payer: "institution",
    current_period_end: days(90),
    institution_id: "north",
    institution_name: "North University",
  }),
  suspended: account(null, {}, { account: { suspended_at: days(-3) } }),
  deleted: account("Sara Haddad", {}, { account: { deleted_at: days(-3) } }),
} satisfies Record<string, AccountAnswer>;

const event = {
  admin_email: null,
  previous_admin_email: null,
  paid_through: null,
  seats: null,
  discount: null,
  actor: NOUR,
  evidence: "Signed agreement on file.",
  stripe_invoice_id: null,
};

export const NORTH: z.input<typeof institutionDetailSchema> = {
  institution_id: "north",
  name: "North University",
  tier: "plus",
  status: "active",
  seats: 40,
  seats_redeemed: 17,
  paid_through: days(200),
  admin_email: "huda@north.example",
  admin_deleted: false,
  events: [
    {
      ...event,
      event_id: "e1",
      kind: "provisioned",
      seats: 30,
      paid_through: days(200),
      at: days(-100),
    },
    { ...event, event_id: "e2", kind: "seats_added", seats: 10, at: days(-20) },
  ],
};
/** The same, once two seats are added for "Two more joined.". */
export const NORTH_ADDED: typeof NORTH = {
  ...NORTH,
  seats: 42,
  events: [
    ...NORTH.events,
    {
      ...event,
      event_id: "e3",
      kind: "seats_added",
      seats: 2,
      evidence: "Two more joined.",
      at: days(0),
    },
  ],
};
const HARBOUR = {
  ...NORTH,
  institution_id: "harbour",
  name: "Harbour College",
  status: "lapsed",
  admin_email: null,
  admin_deleted: null,
};

const NOTICES: z.input<typeof announcementSchema>[] = [
  {
    announcement_id: "a1",
    title_en: "Council remembers where you left off",
    title_ar: "المجلس يتذكر أين توقفت",
    body_en: "Open any Council from your chats and carry on.",
    body_ar: "افتح أي مجلس من محادثاتك وأكمل.",
    published_at: days(-2),
    published_by: NOUR,
    publication_evidence: "Released.",
    withdrawn_at: null,
    withdrawn_by: null,
    withdrawal_evidence: null,
  },
];

export const STANDING: z.input<typeof standingSchema> = {
  suspended_at: null,
  closed_at: null,
  history: [],
};
const PICTURE: z.input<typeof pictureSchema> = {
  pictures: [{ picture_id: "p", source: "upload", created_at: days(-50) }],
  suspended_at: null,
  history: [],
};

export const KEYS = ["EULEN-AAAA-BBBB-CCCC", "EULEN-DDDD-EEEE-FFFF"];

export type Answer = { status?: number; body?: unknown };
export const SIGNED_OUT: Answer = {
  status: 401,
  body: { console_error: { code: "not_signed_in", message: "Sign in to continue." } },
};

/** The console got no answer from the API: a change may have happened, or may yet. */
export const NO_ANSWER: Answer = {
  status: 502,
  body: { console_error: { code: "api_unreachable", message: "" } },
};

export interface Sent {
  method: string;
  path: string;
  body: unknown;
  csrf: string | undefined;
}

/**
 * Answers `/api` as the console would for someone signed in, by method and path, with `given` over
 * it. An address with no answer is the API's 404. Returns every request, so a test can see what was sent.
 */
export async function useConsole(
  context: BrowserContext,
  given: Record<string, Answer | (() => Answer)> = {},
): Promise<Sent[]> {
  const sent: Sent[] = [];
  const answers: Record<string, Answer | (() => Answer)> = {
    "GET /session": { body: { email: NOUR, csrf_token: "token", expires_at: days(1) } },
    "GET /accounts": { body: [ACCOUNTS.idle.account, ACCOUNTS.deleted.account] },
    ...Object.fromEntries(
      Object.entries(ACCOUNTS).flatMap(([id, body]) => [
        [`GET /accounts/${id}`, { body }],
        [
          `GET /accounts/${id}/standing`,
          { body: { ...STANDING, suspended_at: body.account.suspended_at } },
        ],
        [`GET /accounts/${id}/picture`, { body: PICTURE }],
      ]),
    ),
    "GET /institutions": { body: [NORTH, HARBOUR] },
    "GET /institutions/north": { body: NORTH },
    "GET /institutions/harbour": { body: HARBOUR },
    "GET /institutions/quote": {
      body: { discount: "0.1", negotiable: true, limited_by_cost_ceiling: false },
    },
    "GET /announcements": { body: NOTICES },
    "POST /auth/logout": { status: 204 },
    ...given,
  };
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice("/api".length);
    const body: unknown = request.postData() === null ? null : request.postDataJSON();
    sent.push({ method: request.method(), path, body, csrf: request.headers()["x-csrf-token"] });
    const found = answers[`${request.method()} ${path}`];
    const answer: Answer = (typeof found === "function" ? found() : found) ?? {
      status: 404,
      body: { detail: "Not found." },
    };
    await route.fulfill(
      answer.body === undefined
        ? { status: answer.status ?? 204 }
        : { status: answer.status ?? 200, json: answer.body },
    );
  });
  return sent;
}
