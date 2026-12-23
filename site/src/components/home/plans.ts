import { useEffect, useState } from "react";
import { z } from "../../../../src/lib/api/zod";
import { logger } from "../../../../src/lib/log/log";

/**
 * The plans as `eulen-backend` sells them (`GET /v1/plans`, `eulen/accounts/capabilities.py`:
 * `PlansResponse`), read when the page loads and never built into it (docs/design/38-site-structure.md
 * §6). Only what Home shows is kept; decimals arrive as strings and are never recalculated here.
 */
const publishedPlansSchema = z.object({
  plans: z.array(
    z.object({
      tier: z.string(),
      interval: z.string(),
      amount: z.string(),
      currency: z.string(),
      daily_equivalent: z.string(),
      /** A yearly price per month, as the backend rounds it; absent from an older backend. */
      monthly_equivalent: z.string().optional(),
    }),
  ),
  default_interval: z.string(),
});
export type PublishedPlans = z.output<typeof publishedPlansSchema>;
export type PublishedPlan = PublishedPlans["plans"][number];

/** How long Home waits for the prices before saying where else to find them. */
const TIMEOUT_MS = 10_000;

const log = logger("site", "plans");

/** The plans for sale in the period the backend opens on, in the order it serves them. */
export function plansToShow(published: PublishedPlans): PublishedPlan[] {
  return published.plans.filter((plan) => plan.interval === published.default_interval);
}

/** Reads `GET /v1/plans` from `origin`; throws on a network failure, a refusal or a shape it can't read. */
export async function fetchPlans(origin: string, signal: AbortSignal): Promise<PublishedPlans> {
  const response = await fetch(new URL("/v1/plans", origin), {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`GET /v1/plans answered ${response.status}`);
  return publishedPlansSchema.parse(await response.json());
}

export type PlansState =
  | { kind: "loading" }
  | { kind: "ready"; plans: PublishedPlan[]; interval: string }
  | { kind: "failed" };

/**
 * The page's plans: loading, then the backend's plans for its default period, or failed. A missing API
 * origin, a refusal, an unreadable answer and no answer within ten seconds all fail the same way, and the
 * page then points to Pricing.
 */
export function usePublishedPlans(origin: string | undefined): PlansState {
  const [state, setState] = useState<PlansState>({ kind: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    const load = async () => {
      if (origin === undefined || origin === "") throw new Error("No API origin is configured");
      const published = await fetchPlans(origin, controller.signal);
      return {
        kind: "ready",
        plans: plansToShow(published),
        interval: published.default_interval,
      } as const;
    };
    load().then(setState, (error: unknown) => {
      if (controller.signal.aborted && !timedOut(controller)) return;
      log.warn("Home's plans could not be read: {reason}", {
        reason: error instanceof Error ? error.message : "unknown",
      });
      setState({ kind: "failed" });
    });
    return () => {
      window.clearTimeout(timer);
      controller.abort("unmounted");
    };
  }, [origin]);
  return state;
}

/** Whether the request was aborted by its own timeout, rather than by the page leaving. */
function timedOut(controller: AbortController): boolean {
  return controller.signal.reason !== "unmounted";
}
