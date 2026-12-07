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
  /** `none`, `limited` or `full`. */
  deep_research: z.string(),
  council: z.boolean(),
  /** Scheduled agent tasks: their results are an email kind of their own (21-settings-account.md S9). */
  agent_tasks: z.boolean().default(false),
  study_groups: z.boolean(),
  /** The weekly study recap: an email kind of its own. */
  weekly_recap: z.boolean().default(false),
  /** `none`, `basic` or `full`. */
  dashboard: z.string(),
  /** `document`, `structured` or `high_throughput`: every plan has the Writer. */
  writer: z.string(),
});

export const capabilitiesSchema = z.object({
  /** The plan's identifier (`idle`, `plus`, `pro`, `max`). */
  tier: z.string(),
  capabilities: capabilityMatrixSchema,
  /** Every level the deployment offers, in its order, and the deployment's default. */
  reasoning: z.object({ levels: z.array(z.string()), default: z.string() }),
});
export type Capabilities = z.output<typeof capabilitiesSchema>;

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
