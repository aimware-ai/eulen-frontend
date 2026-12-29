import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * What the student's plan permits and what they have left, as `eulen-backend` serves them
 * (`eulen/accounts/capabilities.py`: `CapabilitiesResponse`, `UsageResponse`). The client reads these to
 * choose between shown, shown locked and absent, never to decide what is allowed: the backend refuses
 * regardless (19-workspace-architecture.md §9.4). Enums the backend may grow are read as strings.
 */

/** `CapabilityMatrix`: the plan's entitlements. Only what the workspace reads is kept. */
const capabilityMatrixSchema = z.object({
  /** The reasoning levels this plan may choose (`ReasoningResponse.levels` lists them all). */
  reasoning_levels: z.array(z.string()),
  /** `standard`, `priority` or `highest`: where this plan's messages wait when Eulen is busy. */
  queue_priority: z.string().optional(),
  /** `none`, `limited` or `full`. */
  deep_research: z.string(),
  council: z.boolean(),
  /** Scheduled agent tasks: their results are an email kind of their own (23-settings-account.md S9). */
  agent_tasks: z.boolean().default(false),
  /** Creating a group (Max). */
  study_groups: z.boolean(),
  /** Joining one by invite (Plus and above), and taking part in the ones the student is in. */
  study_group_membership: z.boolean(),
  /** The weekly study recap: an email kind of its own. */
  weekly_recap: z.boolean().default(false),
  /** `none`, `basic` or `full`. */
  dashboard: z.string(),
  /** `document`, `structured` or `high_throughput`: every plan has the Writer. */
  writer: z.string(),
  /**
   * Flashcards and quizzes (28-flashcards-architecture.md §6.4 item 9). Absent from a backend that has
   * not published it yet: unknown, never assumed, so the plans comparison leaves its row out.
   */
  card_sets: z.boolean().optional(),
  /**
   * Making a set from the student's material (a Library item, an answer): one model call, which not
   * every plan includes (`permits` for the generation's action). Absent: unknown, as `card_sets`.
   */
  card_generation: z.boolean().optional(),
  /**
   * Asking Eulen to suggest a change to a Writer document: one model call, which not every plan
   * includes (31-writer-architecture.md §6.4). Absent: unknown, as `card_sets`.
   */
  writer_drafting: z.boolean().optional(),
});
export type CapabilityMatrix = z.output<typeof capabilityMatrixSchema>;

/** `PlanResponse`: one plan for sale, priced by the backend (decimals as strings, never recalculated). */
const planSchema = z.object({
  tier: z.string(),
  /** `year` or `month`. */
  interval: z.string(),
  amount: z.string(),
  currency: z.string(),
  /** The price per day, rounded half-up to the cent by the backend: a conversion, never a discount. */
  daily_equivalent: z.string(),
  /**
   * The price per month (a yearly price over twelve; a monthly price itself), rounded half-up to the
   * cent by the backend, as `daily_equivalent`. Absent from a backend that has not published it yet:
   * the figure is then left out, never worked out here.
   */
  monthly_equivalent: z.string().optional(),
});
export type Plan = z.output<typeof planSchema>;

/** `PoolLimits`: one pool's capacities in both windows. */
const poolLimitsSchema = z.object({
  pool: z.string(),
  capacity_5h: z.string(),
  capacity_5d: z.string(),
});
export type PoolLimits = z.output<typeof poolLimitsSchema>;

/**
 * `AccountBillingResponse` (21-plans-usage-billing-architecture.md §15, G2): the account's own billing
 * facts. `payer` is `card`, `institution`, `grant` or `none`, read as a string because the set may
 * grow.
 */
const accountSchema = z.object({
  interval: z.string().nullable(),
  current_period_end: z.string().nullable(),
  ends_at_period_end: z.boolean(),
  payer: z.string(),
  institution_name: z.string().nullable(),
  has_billing_account: z.boolean(),
});
export type AccountBilling = z.output<typeof accountSchema>;

/**
 * `CapabilitiesResponse`. The three fields added for the plans surfaces (G1, G2) are read as absent when
 * a backend has not published them yet, rather than failing the read: the rail and the composer read this
 * same response, and must never be taken down by the order two deployments land in. What is absent is
 * left out of the page, never guessed (`CLAUDE.md` §1.1).
 */
export const capabilitiesSchema = z.object({
  /** The plan whose entitlements apply now (`idle`, `plus`, `pro`, `max`); Idle while paused. */
  tier: z.string(),
  /** The plan the account holds: what a resume restores. Differs from `tier` exactly while dormant. */
  held_tier: z.string(),
  /** `active`, `past_due`, `paused` or `institutional`. */
  status: z.string(),
  dormant: z.boolean(),
  capabilities: capabilityMatrixSchema,
  /** Every level the deployment offers, in its order, and the deployment's default. */
  reasoning: z.object({ levels: z.array(z.string()), default: z.string() }),
  /** Every tier's matrix, for the comparison. */
  tiers: z.record(z.string(), capabilityMatrixSchema),
  /** The plans for sale, in the tier ladder's order; empty when nothing can be sold now. */
  plans: z.array(planSchema),
  /** The billing period the comparison opens on. */
  default_interval: z.string(),
  /**
   * What kind of allowance each tier has: `windows` (its `tier_limits` are its limit) or
   * `free_session` (Idle: one free session per account, one chat turn with the files it reads and
   * the searches its answer makes; its windows are not its limit). Absent from an older backend.
   */
  allowances: z.record(z.string(), z.string()).nullable().default(null),
  /** Every tier's capacities (G1). */
  tier_limits: z.record(z.string(), z.array(poolLimitsSchema)).nullable().default(null),
  /** Deep research runs per rolling 5 days, by tier: a number where it is limited, null otherwise (G1). */
  deep_research_runs_per_5d: z
    .record(z.string(), z.number().int().nullable())
    .nullable()
    .default(null),
  /** The account's billing facts (G2). */
  account: accountSchema.nullable().default(null),
});
export type Capabilities = z.output<typeof capabilitiesSchema>;

/**
 * `PlansResponse` (`GET /v1/plans`): what anyone may read of the plans, without an account. The same
 * function builds it and `/v1/capabilities`, so its fields are read by the same rules; the marketing
 * site's Pricing reads it (docs/design/38-site-structure.md §6).
 */
export const publishedPlansSchema = capabilitiesSchema.pick({
  reasoning: true,
  tiers: true,
  plans: true,
  default_interval: true,
  allowances: true,
  tier_limits: true,
  deep_research_runs_per_5d: true,
});
export type PublishedPlans = z.output<typeof publishedPlansSchema>;

/** `BudgetResponse`: one pool's allowance. Decimals arrive as strings and are never recalculated here. */
export const budgetPoolSchema = z.object({
  pool: z.string(),
  remaining_5h: z.string(),
  remaining_5d: z.string(),
  capacity_5h: z.string(),
  capacity_5d: z.string(),
  fraction_remaining: z.string(),
  /** The backend's judgment that the pool is near its limit (blueprint §10.3, eulen-backend #154). */
  near: z.boolean(),
});

/** `MessageBlockResponse`: why a message sent now would not be answered now, before it is written. */
const messageBlockSchema = z.object({
  /** The code a send would be refused with (`window_exhausted`, `free_allowance_exhausted`, …). */
  code: z.string(),
  /** That refusal's words, in the account's language. */
  message: z.string().nullable(),
  reset_at: z.iso.datetime({ offset: true }).nullable().default(null),
  overage_available: z.boolean().default(false),
  /** The message is accepted all the same and answered at `reset_at`. */
  waits: z.boolean().default(false),
});
export type MessageBlock = z.output<typeof messageBlockSchema>;

/**
 * `UsageResponse`: what is left in each pool. A turn's `budget` event carries the same shape, sent to
 * the turn's author, so it replaces this in the cache as it arrives.
 */
export const usageSchema = z.object({
  general: budgetPoolSchema,
  web_search: budgetPoolSchema,
  overage_credits: z.string(),
  /** Idle's free allowance; null on a paid plan. */
  free_allowance: z.object({ session_used: z.boolean() }).nullable().default(null),
  /** What stops a message sent now; null when nothing does. */
  message_block: messageBlockSchema.nullable().default(null),
});
export type Usage = z.output<typeof usageSchema>;

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

export function fetchCapabilities(client: ApiClient, signal?: AbortSignal): Promise<Capabilities> {
  return client.request({
    method: "GET",
    path: "/v1/capabilities",
    schema: capabilitiesSchema,
    ...withSignal(signal),
  });
}

export function fetchUsage(client: ApiClient, signal?: AbortSignal): Promise<Usage> {
  return client.request({
    method: "GET",
    path: "/v1/usage",
    schema: usageSchema,
    ...withSignal(signal),
  });
}
