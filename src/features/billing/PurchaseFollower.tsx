import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { IntlShape } from "react-intl";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { logger } from "../../lib/log/log";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";
import { type Capabilities, fetchCapabilities, fetchUsage, type Usage } from "../capabilities/api";
import { fetchSeatFallback } from "./api";
import {
  clearPending,
  type PendingPurchase,
  readPending,
  setCheckAgain,
  setConfirmation,
  signalBillingChanged,
  usePendingPurchase,
} from "./state";
import { FAILURES_BEFORE_NOTICE, isConfirmed, nextReadDelay, phaseAt } from "./confirm";
import { SEAT_FALLBACK_KEY } from "./queries";
import { planName } from "./words";

const log = logger("billing", "follower");

/** A refusal another read will not change: the confirmation stops and names the response. */
function isFinalFailure(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.kind === "http" &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

/**
 * Follows the pending purchase after the student comes back from a payment page
 * (21-plans-usage-billing-architecture.md §9): reads the plan, the credits or the fallback card on the
 * bounded schedule until the backend shows the purchase, says what it knows meanwhile through
 * `state.ts`, and announces the outcome once. Mounted for the signed-in account while a purchase is
 * pending, so it keeps going while the student moves on (§9.4). Its words come from `BillingSlot`'s
 * `intl`: importing react-intl here would change how the first page's script is split.
 */
export function PurchaseFollower({ userId, intl }: { userId: string; intl: IntlShape }) {
  const pending = usePendingPurchase(userId);
  const client = useApiClient();
  const queryClient = useQueryClient();
  // The latest words and clients, without restarting the schedule when they change identity.
  const latest = useRef({ client, queryClient, intl });
  useEffect(() => {
    latest.current = { client, queryClient, intl };
  }, [client, queryClient, intl]);

  const id = pending?.id ?? null;
  const returnedAt = pending?.returnedAt ?? null;

  useEffect(() => {
    // Read here rather than from render: the schedule restarts only for another purchase or return.
    const purchase: PendingPurchase | null = readPending(userId);
    if (purchase === null || purchase.id !== id) {
      setConfirmation(null);
      return undefined;
    }
    /** No more scheduled reads (Check again still reads). */
    let stopped = false;
    /** Unmounted, or another purchase took over: nothing more is said. */
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let reading = false;
    const silent = purchase.kind === "portal";

    const read = async (): Promise<boolean> => {
      const { client: api, queryClient: cache } = latest.current;
      if (purchase.kind === "fallback_card") {
        const fallback = await cache.fetchQuery({
          queryKey: SEAT_FALLBACK_KEY,
          queryFn: ({ signal }) => fetchSeatFallback(api, signal),
          staleTime: 0,
        });
        return fallback.card_on_file === true;
      }
      const capabilities: Capabilities = await cache.fetchQuery({
        queryKey: CAPABILITIES_KEY,
        queryFn: ({ signal }) => fetchCapabilities(api, signal),
        staleTime: 0,
      });
      const usage: Usage | undefined =
        purchase.kind === "overage" || purchase.kind === "portal"
          ? await cache.fetchQuery({
              queryKey: USAGE_KEY,
              queryFn: ({ signal }) => fetchUsage(api, signal),
              staleTime: 0,
            })
          : undefined;
      return isConfirmed(purchase, capabilities, usage);
    };

    const finish = () => {
      if (disposed) return;
      stopped = true;
      const { intl: words, queryClient: cache } = latest.current;
      clearPending();
      setConfirmation(null);
      signalBillingChanged();
      void cache.invalidateQueries({ queryKey: USAGE_KEY });
      const capabilities = cache.getQueryData<Capabilities>(CAPABILITIES_KEY);
      const plan = planName(words, capabilities?.tier ?? purchase.tier ?? "");
      const title =
        purchase.kind === "overage"
          ? words.formatMessage({ id: "billing.confirmed.credits" })
          : purchase.kind === "fallback_card"
            ? words.formatMessage({ id: "billing.confirmed.card" })
            : purchase.kind === "portal"
              ? words.formatMessage({ id: "billing.confirmed.changed" }, { plan })
              : words.formatMessage({ id: "billing.confirmed.plan" }, { plan });
      toast({ id: `billing-${purchase.id}`, status: "success", title });
    };

    const show = (state: "confirming" | "slow" | "unconfirmed" | "offline" | "failing") => {
      if (silent || disposed) return;
      setConfirmation({ state, reference: purchase.id, checking: false });
    };

    const schedule = () => {
      if (stopped) return;
      if (returnedAt === null) return;
      const elapsed = Date.now() - returnedAt;
      const delay = nextReadDelay(elapsed);
      if (delay === null) {
        // Ten minutes without the backend showing it: say what is known, and stop reading on our own.
        stopped = true;
        if (silent) {
          clearPending();
          setConfirmation(null);
          return;
        }
        log.info("A purchase was not confirmed within the schedule, reference {reference}", {
          reference: purchase.id,
          kind: purchase.kind,
        });
        setConfirmation({ state: "unconfirmed", reference: purchase.id, checking: false });
        return;
      }
      timer = setTimeout(() => void attempt(false), delay);
    };

    const attempt = async (manual: boolean) => {
      if (disposed || (stopped && !manual)) return;
      if (reading) return;
      if (!navigator.onLine) {
        show("offline");
        return;
      }
      // The patient phase reads only while the page is seen; coming back reads at once.
      if (!manual && returnedAt !== null && phaseAt(Date.now() - returnedAt) === "patient") {
        if (document.visibilityState === "hidden") return;
      }
      reading = true;
      if (manual) setConfirmation({ state: "unconfirmed", reference: purchase.id, checking: true });
      try {
        const confirmed = await read();
        failures = 0;
        if (confirmed) {
          finish();
          return;
        }
        if (manual) {
          setConfirmation({ state: "unconfirmed", reference: purchase.id, checking: false });
          return;
        }
        if (returnedAt !== null) {
          const phase = phaseAt(Date.now() - returnedAt);
          if (phase !== "stopped") show(phase === "fast" ? "confirming" : "slow");
        }
      } catch (error) {
        if (error instanceof ApiError && error.kind === "signed_out") {
          // The session lifecycle takes over; the purchase waits in the tab.
          stopped = true;
          return;
        }
        if (isFinalFailure(error)) {
          stopped = true;
          if (!silent) {
            setConfirmation({
              state: "failed",
              reference: error.correlationId ?? purchase.id,
              checking: false,
            });
          }
          return;
        }
        failures += 1;
        if (failures >= FAILURES_BEFORE_NOTICE) show("failing");
        else if (manual) {
          setConfirmation({ state: "unconfirmed", reference: purchase.id, checking: false });
        }
      } finally {
        reading = false;
        if (!manual) schedule();
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && !stopped) {
        if (timer !== null) clearTimeout(timer);
        void attempt(false);
      }
    };
    const onOnline = () => {
      if (!stopped) {
        if (timer !== null) clearTimeout(timer);
        void attempt(false);
      }
    };

    setCheckAgain(() => void attempt(true));

    if (returnedAt === null) {
      // Not back through the return route: Back from the payment page, or a later load of the app.
      // One read; if the backend already shows the purchase, it is announced (§8.4, §9.3).
      void read()
        .then((confirmed) => {
          if (confirmed) finish();
        })
        .catch(() => {
          // Nothing to say: the record ages out, and the plan shows as it is.
        });
    } else if (phaseAt(Date.now() - returnedAt) === "stopped") {
      // Back on a later load after the schedule ended: one read, then the state it left.
      stopped = true;
      show("unconfirmed");
      void read()
        .then((confirmed) => {
          if (confirmed) finish();
          else if (silent && !disposed) clearPending();
        })
        .catch(() => undefined);
    } else {
      show("confirming");
      void attempt(false);
    }

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      disposed = true;
      stopped = true;
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      setCheckAgain(null);
    };
  }, [id, returnedAt, userId]);

  return null;
}
