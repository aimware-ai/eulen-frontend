import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { ReferenceId } from "../../components/reference-id";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { UsageMeter } from "../../components/usage-meter";
import { ApiError, useApiClient } from "../../lib/api";
import { useSession } from "../../lib/auth";
import type { MessageId } from "./messages";
import { useOnline } from "../../lib/network/online";
import { CAPABILITIES_KEY, USAGE_KEY, useCapabilities, useUsage } from "../capabilities";
import { type Capabilities, fetchCapabilities, type Usage } from "../capabilities/api";
import { useRouterAnchor } from "../chat/anchor";
import "../shell/shell.css";
import { consentToSeatFallback, redeemKey, withdrawSeatFallback } from "./api";
import "./billing.css";
import { BillingI18n } from "./BillingI18n";
import {
  requestCheckAgain,
  setReturnNotice,
  useConfirmation,
  usePendingPurchase,
  useReturnNotice,
} from "./state";
import { refusalOf, STALE_PLAN_CODES } from "./failures";
import { leaveForCardSetup, useLeaveForPayment } from "./leave";
import { SEAT_FALLBACK_KEY, useSeatFallback } from "./queries";
import { standingOf } from "./standing";
import { longDate, planName } from "./words";

type Translate = (id: MessageId, values?: Record<string, string | number>) => string;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="eulen-settings-section" aria-labelledby={id}>
      <h2 className="eulen-settings-heading" id={id}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The plan's own line, from the backend's billing facts (G2); nothing where they are absent. */
function statusLine(t: Translate, intl: ReturnType<typeof useIntl>, capabilities: Capabilities) {
  const account = capabilities.account;
  const plan = planName(intl, capabilities.tier);
  switch (standingOf(capabilities)) {
    case "paused":
      return t("plan.paused", { plan: planName(intl, capabilities.held_tier) });
    case "institutional": {
      const institution = account?.institution_name ?? null;
      if (institution === null) return null;
      const date = longDate(intl, account?.current_period_end ?? null);
      return date === null
        ? t("plan.institution", { plan, institution })
        : t("plan.institution.until", { plan, institution, date });
    }
    case "paying": {
      if (capabilities.status === "past_due") return t("plan.pastDue", { plan });
      if (account === null) return null;
      const date = longDate(intl, account.current_period_end);
      const interval = account.interval === "year" ? "year" : "month";
      if (account.ends_at_period_end && date !== null) return t("plan.ends", { date });
      if (account.interval === null) return null;
      return date === null ? t("plan.billed", { interval }) : t("plan.renews", { interval, date });
    }
    case "idle":
      return null;
    default:
      return null;
  }
}

/** How much of one window is used, from 0 to 1: drawing only, never a limit of the client's own. */
function usedShare(remaining: string, capacity: string): number {
  const whole = Number(capacity);
  return whole > 0 ? Math.min(1, Math.max(0, 1 - Number(remaining) / whole)) : 1;
}

/** One pool's allowance: the tighter window as the figure, both windows below it (doc 21 §11.1). */
function PoolMeter({ title, pool, t }: { title: string; pool: Usage["general"]; t: Translate }) {
  return (
    <UsageMeter
      title={title}
      total={1}
      used={Math.min(1, Math.max(0, 1 - Number(pool.fraction_remaining)))}
      format={{ style: "percent", maximumFractionDigits: 0 }}
      // "Near" is the backend's judgment (`near`), never a threshold of the client's own.
      nearAt={pool.near ? 0 : 1}
      forecast={false}
      limits={[
        {
          id: "5h",
          label: t("plan.window.hours", { hours: 5 }),
          used: usedShare(pool.remaining_5h, pool.capacity_5h),
          total: 1,
          format: { style: "percent", maximumFractionDigits: 0 },
        },
        {
          id: "5d",
          label: t("plan.window.days", { days: 5 }),
          used: usedShare(pool.remaining_5d, pool.capacity_5d),
          total: 1,
          format: { style: "percent", maximumFractionDigits: 0 },
        },
      ]}
    />
  );
}

/** The confirmation of a purchase the student came back from (doc 21 §9.3), in place of nothing else. */
function ConfirmationBanner({ t, credits }: { t: Translate; credits: boolean }) {
  const confirmation = useConfirmation();
  if (confirmation === null) return null;
  const { state, reference, checking } = confirmation;
  const words: Record<typeof state, MessageId> = {
    confirming: credits ? "billing.confirming.credits" : "billing.confirming",
    slow: credits ? "billing.slow.credits" : "billing.slow",
    unconfirmed: credits ? "billing.unconfirmed.credits" : "billing.unconfirmed",
    offline: "billing.offline",
    failing: "billing.failing",
    failed: "billing.failed",
  };
  const settled = state === "unconfirmed" || state === "failed";
  return (
    <output className="eulen-plan-confirmation">
      <Banner
        tone={settled ? "warning" : "info"}
        action={
          settled ? (
            <Button
              variant="outline"
              size="sm"
              loading={checking}
              loadingLabel={t("billing.checking")}
              onClick={requestCheckAgain}
            >
              {t("billing.checkAgain")}
            </Button>
          ) : undefined
        }
      >
        {t(words[state])}
      </Banner>
      {settled ? <ReferenceId id={reference} /> : null}
    </output>
  );
}

/** The activation key (doc 21 §11.4): trimmed, never logged, never retried on an unknown outcome. */
function ActivationKey({ t, capabilities }: { t: Translate; capabilities: Capabilities }) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(() => window.location.hash === "#activation-key");
  // Whether an earlier attempt from this page went unanswered: only then can a seat already held be
  // that attempt's own success (doc 21 §11.4).
  const [unanswered, setUnanswered] = useState(false);

  const succeeded = (plan: string, institution: string, date: string | null) => {
    setUnanswered(false);
    setKey("");
    setError(null);
    setOpen(false);
    toast({
      status: "success",
      title:
        date === null
          ? t("plan.institution", { plan, institution })
          : t("plan.key.success", { plan, institution, date }),
    });
  };

  /** Whether the account is now on an institution's plan it was not on before sending (§11.4). */
  const redeemedMeanwhile = async (before: Capabilities["account"]) => {
    const now = await queryClient.fetchQuery({
      queryKey: CAPABILITIES_KEY,
      queryFn: ({ signal }) => fetchCapabilities(client, signal),
      staleTime: 0,
    });
    const account = now.account;
    const changed =
      now.status === "institutional" &&
      account !== null &&
      account.payer === "institution" &&
      (before === null ||
        before.payer !== "institution" ||
        account.institution_name !== before.institution_name ||
        account.current_period_end !== before.current_period_end);
    return changed ? now : null;
  };

  const submit = async () => {
    const trimmed = key.trim();
    if (trimmed === "") {
      setError(t("plan.key.empty"));
      return;
    }
    const before = capabilities.account;
    setBusy(true);
    setError(null);
    try {
      const redemption = await redeemKey(client, trimmed);
      void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
      void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
      succeeded(
        planName(intl, redemption.tier),
        redemption.institution_name,
        longDate(intl, redemption.paid_through),
      );
    } catch (failure) {
      const unknownOutcome =
        failure instanceof ApiError && (failure.kind === "network" || failure.kind === "timeout");
      const maybeOurs =
        unknownOutcome ||
        (unanswered && failure instanceof ApiError && failure.code === "seat_already_held");
      if (maybeOurs) {
        try {
          const now = await redeemedMeanwhile(before);
          if (now !== null) {
            succeeded(
              planName(intl, now.tier),
              now.account?.institution_name ?? "",
              longDate(intl, now.account?.current_period_end ?? null),
            );
            return;
          }
        } catch {
          // The plan could not be read either: say what is known about the key below.
        }
      }
      if (
        failure instanceof ApiError &&
        failure.code !== null &&
        STALE_PLAN_CODES.has(failure.code)
      ) {
        void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
      }
      if (failure instanceof ApiError && failure.code === "rate_limited") {
        const minutes = Math.max(1, Math.ceil((failure.retryAfterMs ?? 60_000) / 60_000));
        setError(t("plan.key.rateLimited", { minutes }));
      } else if (unknownOutcome) {
        setUnanswered(true);
        setError(t("plan.key.cantConnect"));
      } else {
        setError(refusalOf(failure, intl).message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="activation-key">
      <Disclosure label={t("plan.key.disclosure")} open={open} onOpenChange={setOpen}>
        <form
          className="eulen-plan-key"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Input
            label={t("plan.key.label")}
            description={t("plan.key.hint")}
            value={key}
            onValueChange={(value) => setKey(value)}
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="characters"
            {...(error === null ? {} : { error })}
          />
          <Button
            type="submit"
            variant="outline"
            loading={busy}
            loadingLabel={t("plan.key.activating")}
          >
            {t("plan.key.activate")}
          </Button>
        </form>
      </Disclosure>
    </div>
  );
}

/** An institution's plan and the student's own card behind it (doc 21 §11.3). */
function Institution({
  t,
  capabilities,
  usage,
}: {
  t: Translate;
  capabilities: Capabilities;
  usage: Usage | undefined;
}) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const session = useSession();
  const fallback = useSeatFallback(true);
  const [busy, setBusy] = useState(false);
  const offer = fallback.data;
  const plan = planName(intl, capabilities.tier);

  const agree = async () => {
    if (offer?.wording_version == null || session.status !== "signed_in") return;
    setBusy(true);
    try {
      const answer = await consentToSeatFallback(client, offer.wording_version);
      if (answer.setup_url !== null) {
        leaveForCardSetup(answer.setup_url, session.userId, capabilities, usage);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: SEAT_FALLBACK_KEY });
    } catch (error) {
      // A superseded wording: read the offer again, so the words shown are the ones in force.
      void queryClient.invalidateQueries({ queryKey: SEAT_FALLBACK_KEY });
      const refusal = refusalOf(error, intl);
      toast({ status: "failure", title: t("plan.fallback.failed"), description: refusal.message });
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      await withdrawSeatFallback(client);
      await queryClient.invalidateQueries({ queryKey: SEAT_FALLBACK_KEY });
      toast({ status: "success", title: t("plan.fallback.offDone") });
    } catch (error) {
      const refusal = refusalOf(error, intl);
      toast({ status: "failure", title: t("plan.fallback.failed"), description: refusal.message });
    } finally {
      setBusy(false);
    }
  };

  if (offer === undefined || !offer.available) return null;
  return (
    <div className="eulen-plan-status">
      <h3 className="eulen-settings-heading">{t("plan.fallback.title")}</h3>
      {offer.consented ? (
        <>
          <p className="eulen-plan-line">
            {offer.card_on_file === false
              ? t("plan.fallback.noCard")
              : t("plan.fallback.agreed", { plan })}
          </p>
          {offer.card_on_file === false ? (
            <Button variant="outline" loading={busy} onClick={() => void agree()}>
              {t("plan.fallback.saveCard")}
            </Button>
          ) : null}
          <Button variant="ghost" loading={busy} onClick={() => void turnOff()}>
            {t("plan.fallback.off")}
          </Button>
        </>
      ) : (
        <>
          {/* The server's words, whole: the consent is to exactly these (doc 21 §11.3). */}
          <p className="eulen-plan-wording" dir="auto">
            {offer.wording}
          </p>
          <Button variant="outline" loading={busy} onClick={() => void agree()}>
            {t("plan.fallback.agree")}
          </Button>
        </>
      )}
    </div>
  );
}

/**
 * Plan and usage (22-plans-brief.md §4.2): the student's plan and its state with the view's one primary
 * action, the allowance, extra credits, billing settings, an institution's plan, and an activation key.
 */
export function PlanScreen() {
  return (
    <BillingI18n>
      <Plan />
    </BillingI18n>
  );
}

function Plan() {
  const intl = useIntl();
  const t: Translate = (id, values) => intl.formatMessage({ id }, values);
  const session = useSession();
  const online = useOnline();
  const capabilitiesQuery = useCapabilities();
  const usageQuery = useUsage();
  const capabilities = capabilitiesQuery.data;
  const usage = usageQuery.data;
  const notice = useReturnNotice();
  const pending = usePendingPurchase(session.status === "signed_in" ? session.userId : "");
  const confirmation = useConfirmation();
  const renderLink = useRouterAnchor();
  const { leave, leaving } = useLeaveForPayment();
  const [refusal, setRefusal] = useState<string | null>(null);

  useEffect(() => () => setReturnNotice(null), []);

  if (capabilities === undefined) {
    if (capabilitiesQuery.isError) {
      const error = capabilitiesQuery.error;
      const offline = !online || (error instanceof ApiError && error.kind === "network");
      return (
        <div className="eulen-settings-page">
          <div className="eulen-page">
            <StateMessage
              tone={offline ? "unavailable" : "failure"}
              title={t(offline ? "plan.offline" : "plan.failed")}
              reference={error instanceof ApiError ? error.correlationId : null}
              action={
                offline ? undefined : (
                  <Button variant="outline" onClick={() => void capabilitiesQuery.refetch()}>
                    {t("chat.tryAgain")}
                  </Button>
                )
              }
            />
          </div>
        </div>
      );
    }
    return (
      <div className="eulen-settings-page" aria-busy="true">
        <div className="eulen-page">
          <output className="eulen-visually-hidden">{t("plan.loading")}</output>
          <Placeholder variant="lines" count={6} />
        </div>
      </div>
    );
  }

  const standing = standingOf(capabilities);
  const account = capabilities.account;
  const confirming = confirmation !== null && pending !== null && pending.kind !== "portal";
  const credits = usage?.overage_credits ?? "0";
  const creditCount = Math.floor(Number(credits));

  const openSettings = () => {
    setRefusal(null);
    leave({ kind: "portal" }, "portal").catch((error: unknown) => {
      setRefusal(refusalOf(error, intl).message);
    });
  };
  const resume = () => {
    setRefusal(null);
    leave(
      {
        kind: "subscription",
        tier: capabilities.held_tier,
        interval: account?.interval ?? capabilities.default_interval,
      },
      "resume",
    ).catch((error: unknown) => setRefusal(refusalOf(error, intl).message));
  };

  const line = statusLine(t, intl, capabilities);
  let primary: ReactNode = null;
  if (standing === "idle") {
    primary = (
      <ButtonLink href="/plans" render={renderLink}>
        {t("plan.seePlans")}
      </ButtonLink>
    );
  } else if (standing === "paused") {
    primary = (
      <Button loading={leaving === "resume"} loadingLabel={t("plans.opening")} onClick={resume}>
        {t("plans.resume", { plan: planName(intl, capabilities.held_tier) })}
      </Button>
    );
  } else if (standing === "paying" && capabilities.status === "past_due") {
    primary = (
      <Button
        loading={leaving === "portal"}
        loadingLabel={t("plans.opening")}
        onClick={openSettings}
      >
        {t("plan.billing.open")}
      </Button>
    );
  }

  return (
    <div className="eulen-settings-page">
      <div className="eulen-page">
        {notice === "cardNotSaved" ? (
          <Banner
            tone="info"
            action={
              <Button variant="ghost" size="sm" onClick={() => setReturnNotice(null)}>
                {t("toast.close")}
              </Button>
            }
          >
            {t("billing.cardNotSaved")}
          </Banner>
        ) : null}

        <div className="eulen-plan-status">
          <p className="eulen-plan-name">
            <bdi>
              {planName(intl, standing === "paused" ? capabilities.held_tier : capabilities.tier)}
            </bdi>
          </p>
          {confirming ? (
            <ConfirmationBanner t={t} credits={pending.kind === "overage"} />
          ) : (
            <>
              {standing === "idle" ? (
                <p className="eulen-plan-line">
                  {t(
                    usage?.free_allowance?.session_used === true
                      ? "plan.idle.used"
                      : "plan.idle.unused",
                  )}
                </p>
              ) : line === null ? null : (
                <p className="eulen-plan-line">{line}</p>
              )}
              {primary}
              {refusal === null ? null : (
                <p className="eulen-plan-refusal" role="alert">
                  {refusal}
                </p>
              )}
            </>
          )}
        </div>

        {standing === "idle" || usage === undefined ? null : (
          <Section id="eulen-plan-allowance" title={t("plan.allowance")}>
            <div className="eulen-plan-meters">
              <PoolMeter title={t("plan.pool.general")} pool={usage.general} t={t} />
              <PoolMeter title={t("plan.pool.webSearch")} pool={usage.web_search} t={t} />
            </div>
          </Section>
        )}

        {creditCount > 0 ? (
          <Section id="eulen-plan-credits" title={t("plan.credits")}>
            <p className="eulen-plan-line">{t("plan.credits.value", { credits: creditCount })}</p>
          </Section>
        ) : null}

        {account?.has_billing_account === true && standing !== "institutional" ? (
          <Section id="eulen-plan-billing" title={t("plan.billing")}>
            <p className="eulen-settings-note">{t("plan.billing.line")}</p>
            {standing === "paying" && capabilities.status === "past_due" ? null : (
              <div>
                <Button
                  variant="outline"
                  loading={leaving === "portal"}
                  loadingLabel={t("plans.opening")}
                  onClick={openSettings}
                >
                  {t("plan.billing.open")}
                </Button>
              </div>
            )}
          </Section>
        ) : null}

        {standing === "institutional" ? (
          <Section id="eulen-plan-institution" title={t("plan.institutionHeading")}>
            <Institution t={t} capabilities={capabilities} usage={usage} />
            {account?.has_billing_account === true ? (
              <div>
                <Button
                  variant="ghost"
                  loading={leaving === "portal"}
                  loadingLabel={t("plans.opening")}
                  onClick={openSettings}
                >
                  {t("plan.billing.open")}
                </Button>
              </div>
            ) : null}
          </Section>
        ) : null}

        <ActivationKey t={t} capabilities={capabilities} />
      </div>
    </div>
  );
}
