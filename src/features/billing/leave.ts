import { useQueryClient } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useApiClient } from "../../lib/api";
import { useSession } from "../../lib/auth";
import { safeReturnPath } from "../../lib/auth/redirect";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";
import { type Capabilities, fetchCapabilities, fetchUsage, type Usage } from "../capabilities/api";
import { openBillingSettings, startCheckout, startOverage } from "./api";
import { baselineOf } from "./confirm";
import { type PendingBlock, type PurchaseKind, writePending } from "./pending";

/** What the student is leaving for. A plan names its tier and billing period. */
export type Destination =
  | { kind: "subscription"; tier: string; interval: string }
  | { kind: "overage"; block: PendingBlock | null }
  | { kind: "portal" };

/** Sends the browser to a payment page in this same tab (doc 21 §8.2). A seam for tests. */
export const paymentNavigation = {
  assign(url: string): void {
    window.location.assign(url);
  },
};

/**
 * Leaves for a payment page (21-plans-usage-billing-architecture.md §8.2): asks the backend for the
 * page, writes the pending purchase with what to compare against on return, then goes there in this tab.
 * A refusal rejects with the backend's error, and nothing is stored or opened. One key per press: a
 * retry of the same request reuses it, a new press is a new action with a new key (§7.2).
 */
export function useLeaveForPayment() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const session = useSession();
  const pathname = useRouterState({
    select: (state) => `${state.location.pathname}${state.location.searchStr}`,
  });
  const [leaving, setLeaving] = useState<string | null>(null);

  // Back from the payment page can restore this page with its button still busy (bfcache): reset it.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const leave = useCallback(
    async (destination: Destination, label: string): Promise<void> => {
      if (session.status !== "signed_in") return;
      setLeaving(label);
      const key = crypto.randomUUID();
      try {
        // What the return is compared against: the plan as the backend reports it now. Read first, so
        // nothing is opened at the payment processor if it cannot be.
        const capabilities = await queryClient.ensureQueryData({
          queryKey: CAPABILITIES_KEY,
          queryFn: ({ signal }) => fetchCapabilities(client, signal),
        });
        const usage =
          destination.kind === "overage"
            ? await queryClient.fetchQuery({
                queryKey: USAGE_KEY,
                queryFn: ({ signal }) => fetchUsage(client, signal),
                staleTime: 0,
              })
            : queryClient.getQueryData<Usage>(USAGE_KEY);
        const url =
          destination.kind === "subscription"
            ? await startCheckout(
                client,
                { tier: destination.tier, interval: destination.interval },
                key,
              )
            : destination.kind === "overage"
              ? await startOverage(client, key)
              : await openBillingSettings(client);
        const kind: PurchaseKind = destination.kind;
        writePending({
          id: key,
          kind,
          tier: destination.kind === "subscription" ? destination.tier : null,
          interval: destination.kind === "subscription" ? destination.interval : null,
          userId: session.userId,
          from: safeReturnPath(pathname),
          baseline: baselineOf(capabilities, usage),
          block: destination.kind === "overage" ? destination.block : null,
          startedAt: Date.now(),
          returnedAt: null,
          outcome: null,
        });
        paymentNavigation.assign(url);
      } catch (error) {
        setLeaving(null);
        throw error;
      }
    },
    [client, queryClient, session, pathname],
  );

  return { leave, leaving };
}

/** Writes the pending purchase for a fallback card's setup page, then goes there (doc 21 §11.3). */
export function leaveForCardSetup(
  url: string,
  userId: string,
  from: string,
  capabilities: Capabilities,
  usage: Usage | undefined,
): void {
  writePending({
    id: crypto.randomUUID(),
    kind: "fallback_card",
    tier: null,
    interval: null,
    userId,
    from: safeReturnPath(from),
    baseline: baselineOf(capabilities, usage),
    block: null,
    startedAt: Date.now(),
    returnedAt: null,
    outcome: null,
  });
  paymentNavigation.assign(url);
}
