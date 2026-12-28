import { useCallback, useEffect, useState } from "react";
import type { PublishedPlans } from "../../../../src/features/capabilities/api";

/**
 * Pricing's plans (docs/design/38-site-structure.md §6, §7; 50-site-pricing.md §2): all of `GET
 * /v1/plans`, read when the page loads and never built into it, by the app's own schema
 * (`publishedPlansSchema`), so prices, periods and every plan's differences are read as the app reads
 * them. Decimals arrive as strings and are never recalculated here. The schema is fetched along with the
 * prices, and the log only when there is something to say, so neither holds the page up.
 */

/** How long the page waits for the prices before saying they can't be shown. */
const TIMEOUT_MS = 10_000;

export type PricingState =
  | { kind: "loading" }
  | { kind: "ready"; published: PublishedPlans }
  | { kind: "failed"; offline: boolean };

/** Whether the browser says it has no connection: the failure is then said as a connection problem. */
function isOffline(): boolean {
  return typeof navigator !== "undefined" && !navigator.onLine;
}

/** Reads `GET /v1/plans`; throws on a network failure, a refusal or a shape it can't read. */
async function fetchPublished(origin: string, signal: AbortSignal): Promise<PublishedPlans> {
  const [response, { publishedPlansSchema }] = await Promise.all([
    fetch(new URL("/v1/plans", origin), { signal, headers: { Accept: "application/json" } }),
    import("../../../../src/features/capabilities/api"),
  ]);
  if (!response.ok) throw new Error(`GET /v1/plans answered ${response.status}`);
  return publishedPlansSchema.parse(await response.json());
}

async function report(attempt: number, error: unknown): Promise<void> {
  const { logger } = await import("../../../../src/lib/log/log");
  logger("site", "pricing").warn("Pricing's plans could not be read (try {attempt}): {reason}", {
    attempt,
    reason: error instanceof Error ? error.message : "unknown",
  });
}

/**
 * The plans as the backend publishes them: loading, ready, or failed (a missing origin, a refusal, an
 * unreadable answer, ten seconds without one, or no connection, which is said as such). `retry` asks
 * again, on a press only; a failure while offline is also retried by itself once the browser is back
 * online. No earlier or guessed price is ever kept to fall back on.
 */
export function usePricing(origin: string | undefined): {
  state: PricingState;
  retry: () => void;
} {
  const [state, setState] = useState<PricingState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  // Asking again shows the loading state at once, from the press itself, then reads again.
  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);
    const load = async () => {
      if (origin === undefined || origin === "") throw new Error("No API origin is configured");
      return fetchPublished(origin, controller.signal);
    };
    load().then(
      (published) => setState({ kind: "ready", published }),
      (error: unknown) => {
        if (controller.signal.aborted && !timedOut) return;
        // Offline the log itself may not come; the page says what happened either way.
        report(attempt + 1, error).catch(() => undefined);
        setState({ kind: "failed", offline: isOffline() });
      },
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort("unmounted");
    };
  }, [origin, attempt]);

  // Offline, the page asks again by itself as soon as the connection is back.
  useEffect(() => {
    if (state.kind !== "failed" || !state.offline) return undefined;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [state, retry]);

  return { state, retry };
}
