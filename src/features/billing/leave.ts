import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { type ApiClient, useApiClient } from "../../lib/api";
import { useSession } from "../../lib/auth";
import { safeReturnPath } from "../../lib/auth/redirect";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";
import { type Capabilities, fetchCapabilities, fetchUsage, type Usage } from "../capabilities/api";
import { openBillingSettings, startCheckout, startOverage } from "./api";
import { type PendingBlock, type PurchaseKind, useBusyUntilShown, writePending } from "./state";
import { baselineOf } from "./confirm";

/** What the student is leaving for. A plan names its tier and billing period. */
export type Destination =
  | { kind: "subscription"; tier: string; interval: string }
  | { kind: "overage"; block: PendingBlock | null }
  | { kind: "portal"; action?: "cancel" };

/** Sends the browser to a payment page in this same tab (doc 21 §8.2). A seam for tests. */
export const paymentNavigation = {
  assign(url: string): void {
    window.location.assign(url);
  },
};

/** The in-app address the student is leaving from, query included. */
function here(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/**
 * Leaves for a payment page (21-plans-usage-billing-architecture.md §8.2): reads the plan to compare
 * against on return, asks the backend for the page, writes the pending purchase, then goes there in this
 * tab. A refusal rejects with the backend's error, and nothing is stored or opened. One key per call: a
 * retry of the same request reuses it, a new press is a new action with a new key (§7.2).
 */
export async function leaveForPayment(
  deps: { client: ApiClient; queryClient: QueryClient; userId: string },
  destination: Destination,
): Promise<void> {
  const { client, queryClient, userId } = deps;
  const key = crypto.randomUUID();
  // Read first, so nothing is opened at the payment processor if the plan cannot be.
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
      ? await startCheckout(client, { tier: destination.tier, interval: destination.interval }, key)
      : destination.kind === "overage"
        ? await startOverage(client, key)
        : await openBillingSettings(client, destination.action);
  const kind: PurchaseKind = destination.kind;
  writePending({
    id: key,
    kind,
    tier: destination.kind === "subscription" ? destination.tier : null,
    interval: destination.kind === "subscription" ? destination.interval : null,
    userId,
    from: safeReturnPath(here()),
    baseline: baselineOf(capabilities, usage),
    block: destination.kind === "overage" ? destination.block : null,
    startedAt: Date.now(),
    returnedAt: null,
    outcome: null,
  });
  paymentNavigation.assign(url);
}

/** `leaveForPayment` for a page's buttons: which one is busy, reset if Back restores the page. */
export function useLeaveForPayment() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const session = useSession();
  const [leaving, setLeaving] = useBusyUntilShown();

  const leave = useCallback(
    async (destination: Destination, label: string): Promise<void> => {
      if (session.status !== "signed_in") return;
      setLeaving(label);
      try {
        await leaveForPayment({ client, queryClient, userId: session.userId }, destination);
      } catch (error) {
        setLeaving(null);
        throw error;
      }
    },
    [client, queryClient, session, setLeaving],
  );

  return { leave, leaving };
}

/** Writes the pending purchase for a fallback card's setup page, then goes there (doc 21 §11.3). */
export function leaveForCardSetup(
  url: string,
  userId: string,
  capabilities: Capabilities,
  usage: Usage | undefined,
): void {
  writePending({
    id: crypto.randomUUID(),
    kind: "fallback_card",
    tier: null,
    interval: null,
    userId,
    from: safeReturnPath(here()),
    baseline: baselineOf(capabilities, usage),
    block: null,
    startedAt: Date.now(),
    returnedAt: null,
    outcome: null,
  });
  paymentNavigation.assign(url);
}
