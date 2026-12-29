import { z } from "../../../src/lib/api/zod";

/**
 * What Eulen's API answers the staff, as eulen-backend's operator surface states it
 * (`eulen/billing/account_admin.py`, `eulen/accounts/standing_admin.py`, `eulen/billing/admin.py`,
 * `eulen/retention/admin.py`). Only the fields a screen shows are read. A value a later
 * release may add to a list of names is read as plain text, so it shows rather than failing the page.
 */

export const TIERS = ["idle", "plus", "pro", "max"] as const;
export const tierSchema = z.enum(TIERS);
export type Tier = z.infer<typeof tierSchema>;
/** The plans that can be given, sold to an institution, or bought. */
export type PaidTier = Exclude<Tier, "idle">;
export const PAID_TIERS = ["plus", "pro", "max"] as const satisfies readonly PaidTier[];

const instant = z.string();

export const accountSummarySchema = z.object({
  user_id: z.string(),
  email: z.string(),
  display_name: z.string().nullable(),
  created_at: instant,
  suspended_at: instant.nullable(),
  closed_at: instant.nullable(),
  deleted_at: instant.nullable(),
});
export type AccountSummary = z.infer<typeof accountSummarySchema>;

const planSchema = z.object({
  tier: tierSchema,
  status: z.string(),
  payer: z.string(),
  billing_interval: z.string().nullable(),
  current_period_end: instant.nullable(),
  ends_at_period_end: z.boolean(),
  institution_id: z.string().nullable(),
  institution_name: z.string().nullable(),
});
export type Plan = z.infer<typeof planSchema>;

const grantSchema = z.object({
  grant_id: z.string(),
  tier: tierSchema,
  expires_at: instant.nullable(),
  granted_by: z.string(),
  reason: z.string(),
  granted_at: instant,
});

const endedGrantSchema = grantSchema.extend({
  ended_at: instant.nullable(),
  end_cause: z.string().nullable(),
  ended_by: z.string().nullable(),
  end_reason: z.string().nullable(),
});

const budgetSchema = z.object({
  capacity_5h: z.coerce.number(),
  capacity_5d: z.coerce.number(),
  remaining_5h: z.coerce.number(),
  remaining_5d: z.coerce.number(),
});
export type Budget = z.infer<typeof budgetSchema>;

const transitionSchema = z.object({
  at: instant,
  from_tier: z.string(),
  to_tier: z.string(),
  to_status: z.string(),
  reason: z.string(),
});
export type Transition = z.infer<typeof transitionSchema>;

export const accountSchema = z.object({
  account: accountSummarySchema.extend({
    email_verified_at: instant.nullable(),
    role: z.string().nullable(),
    preferred_language: z.string(),
  }),
  plan: planSchema,
  grant: grantSchema.nullable(),
  usage: z.object({
    general: budgetSchema,
    web_search: budgetSchema,
    overage_credits: z.coerce.number(),
    free_allowance: z.object({ session_used: z.boolean() }).nullable(),
  }),
  plan_history: z.array(transitionSchema),
  grants: z.array(endedGrantSchema),
  renewal_stops: z.array(
    z.object({
      stop_id: z.string(),
      stopped_by: z.string(),
      reason: z.string(),
      stopped_at: instant,
    }),
  ),
});
export type Account = z.infer<typeof accountSchema>;

export const planChangeSchema = z.object({ changed: z.boolean(), account: accountSchema });

export const standingSchema = z.object({
  suspended_at: instant.nullable(),
  closed_at: instant.nullable(),
  history: z.array(
    z.object({
      action: z.string(),
      reason_en: z.string().nullable(),
      reason_ar: z.string().nullable(),
      operator: z.string(),
      evidence: z.string(),
      at: instant,
      emailed_at: instant.nullable(),
    }),
  ),
});
export type Standing = z.infer<typeof standingSchema>;
export const standingChangeSchema = z.object({
  changed: z.boolean(),
  emailed: z.boolean(),
  account: standingSchema,
});

export const pictureSchema = z.object({
  pictures: z.array(z.object({ picture_id: z.string(), source: z.string(), created_at: instant })),
  suspended_at: instant.nullable(),
  history: z.array(
    z.object({ action: z.string(), operator: z.string(), evidence: z.string(), at: instant }),
  ),
});
export type Picture = z.infer<typeof pictureSchema>;
export const pictureChangeSchema = z.object({ changed: z.boolean(), account: pictureSchema });

export const institutionSchema = z.object({
  institution_id: z.string(),
  name: z.string(),
  tier: tierSchema,
  status: z.string(),
  seats: z.number(),
  seats_redeemed: z.number(),
  paid_through: instant.nullable(),
  admin_email: z.string().nullable(),
  admin_deleted: z.boolean().nullable(),
});
export type Institution = z.infer<typeof institutionSchema>;

const institutionEventSchema = z.object({
  event_id: z.string(),
  kind: z.string(),
  admin_email: z.string().nullable(),
  previous_admin_email: z.string().nullable(),
  paid_through: instant.nullable(),
  seats: z.number().nullable(),
  discount: z.coerce.number().nullable(),
  actor: z.string().nullable(),
  evidence: z.string().nullable(),
  stripe_invoice_id: z.string().nullable(),
  at: instant,
});
export type InstitutionEvent = z.infer<typeof institutionEventSchema>;

export const institutionDetailSchema = institutionSchema.extend({
  events: z.array(institutionEventSchema),
});
export type InstitutionDetail = z.infer<typeof institutionDetailSchema>;

export const institutionChangeSchema = z.object({
  changed: z.boolean(),
  institution: institutionDetailSchema,
});
export const issuedKeysSchema = institutionChangeSchema.extend({
  activation_keys: z.array(z.string()),
});
export const provisionedSchema = z.object({
  institution_id: z.string(),
  activation_keys: z.array(z.string()),
});
export const quoteSchema = z.object({
  discount: z.coerce.number(),
  negotiable: z.boolean(),
  /** The most these seats can carry is already what the schedule gives: nothing above it is taken. */
  limited_by_cost_ceiling: z.boolean(),
});
export type Quote = z.infer<typeof quoteSchema>;

export const announcementSchema = z.object({
  announcement_id: z.string(),
  title_en: z.string(),
  title_ar: z.string(),
  body_en: z.string().nullable(),
  body_ar: z.string().nullable(),
  published_at: instant,
  published_by: z.string(),
  publication_evidence: z.string(),
  withdrawn_at: instant.nullable(),
  withdrawn_by: z.string().nullable(),
  withdrawal_evidence: z.string().nullable(),
});
export type Notice = z.infer<typeof announcementSchema>;
export const withdrawalSchema = z.object({
  changed: z.boolean(),
  announcement: announcementSchema,
});
