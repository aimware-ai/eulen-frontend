import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, LinkButton } from "../../components/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "../../components/card";
import { Facts } from "../../components/facts";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { Segment, SegmentedControl } from "../../components/segmented-control";
import { ApiError } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import type { MessageId } from "./messages";
import { useOnline } from "../../lib/network/online";
import { CAPABILITIES_KEY, useCapabilities, useUsage } from "../capabilities";
import type { Capabilities } from "../capabilities/api";
import { useRouterAnchor } from "../chat/anchor";
import "../shell/shell.css";
import "./billing.css";
import { BillingI18n } from "./BillingI18n";
import { comparisonRows, EMPHASIZED_TIER, offerFor, paidTiers } from "./compare";
import { type Refusal, refusalOf, STALE_PLAN_CODES } from "./failures";
import { useLeaveForPayment } from "./leave";
import { setReturnNotice, useReturnNotice } from "./state";
import type { PlansSearch } from "./search";
import { type Standing, standingOf } from "./standing";
import { formatMoney } from "../../lib/i18n/money";
import { grantedLine, longDate, planName } from "./words";

/** The lead line: why the student is here, then the content (22-plans-brief.md §4.1). */
function leadOf(
  intl: ReturnType<typeof useIntl>,
  capabilities: Capabilities,
  standing: Standing,
  freeUsed: boolean,
  canBuy: boolean,
): string | null {
  const plan = planName(intl, standing === "paused" ? capabilities.held_tier : capabilities.tier);
  switch (standing) {
    case "paused":
      return intl.formatMessage({ id: "plans.lead.paused" }, { plan });
    case "paying":
      return intl.formatMessage({ id: "plans.lead.paying" }, { plan });
    case "institutional": {
      const institution = capabilities.account?.institution_name ?? null;
      // Without the institution's name (a backend before G2) there is nothing true to lead with.
      return institution === null
        ? null
        : intl.formatMessage(
            { id: "plans.lead.institution" },
            { plan, institution: isolate(institution) },
          );
    }
    case "granted": {
      // With no plan above it to buy, there is nothing to say about replacing it.
      if (!canBuy) return grantedLine(intl, capabilities);
      const date = longDate(intl, capabilities.account?.current_period_end ?? null);
      return intl.formatMessage(
        { id: date === null ? "plans.lead.granted" : "plans.lead.granted.until" },
        { plan, date },
      );
    }
    case "idle":
      return intl.formatMessage({ id: freeUsed ? "plans.lead.freeUsed" : "plans.lead.freeUnused" });
    default: {
      const unhandled: never = standing;
      return unhandled;
    }
  }
}

/**
 * Which plans may be chosen here, by the student's standing: all of them on Idle or paused; none while
 * paying (billing settings changes a plan, and the backend refuses a second checkout); on an
 * institution's plan or one given free, only those above it (P5): buying one replaces it at once, and
 * nobody should pay for what they already have.
 */
function choosable(tiers: readonly string[], capabilities: Capabilities, standing: Standing) {
  if (standing === "paying") return new Set<string>();
  if (standing === "institutional" || standing === "granted") {
    const held = tiers.indexOf(capabilities.tier);
    return new Set(held === -1 ? [] : tiers.slice(held + 1));
  }
  return new Set(tiers);
}

/**
 * Plans (22-plans-brief.md §4.1, §5): the paid plans compared in the ladder's order, yearly or monthly,
 * with one emphasized and each priced by the backend, and choosing one sends the student to pay.
 */
export function PlansScreen() {
  return (
    <BillingI18n>
      <Plans />
    </BillingI18n>
  );
}

function Plans() {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search: PlansSearch = useSearch({ strict: false });
  const online = useOnline();
  const capabilitiesQuery = useCapabilities();
  const usageQuery = useUsage();
  const capabilities = capabilitiesQuery.data;
  const renderLink = useRouterAnchor();
  const notice = useReturnNotice();
  const { leave, leaving } = useLeaveForPayment();
  const [refusal, setRefusal] = useState<{ tier: string; refusal: Refusal } | null>(null);

  // The arrival notice belongs to this visit only.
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
              title={t(offline ? "plans.offline" : "plans.failed")}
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
        <div className="eulen-page eulen-plans">
          <output className="eulen-visually-hidden">{t("plans.loading")}</output>
          <Placeholder variant="block" count={3} />
        </div>
      </div>
    );
  }

  const tiers = paidTiers(capabilities.plans);
  const standing = standingOf(capabilities);
  const interval =
    search.interval ?? (capabilities.default_interval === "month" ? "month" : "year");
  const freeUsed = usageQuery.data?.free_allowance?.session_used === true;
  const open = choosable(tiers, capabilities, standing);
  // One emphasized plan: the one to resume when paused, otherwise Plus (P1).
  const emphasized =
    standing === "paused" && tiers.includes(capabilities.held_tier)
      ? capabilities.held_tier
      : EMPHASIZED_TIER;
  // Plus first in reading order (P1), the rest in the ladder's order after it.
  const ordered = tiers.includes(emphasized)
    ? [emphasized, ...tiers.filter((tier) => tier !== emphasized)]
    : tiers;
  const base = tiers[0] ?? EMPHASIZED_TIER;
  const rows = comparisonRows(intl, capabilities, tiers, base);
  const current = standing === "idle" || standing === "paused" ? null : capabilities.tier;
  const lead = leadOf(intl, capabilities, standing, freeUsed, open.size > 0);
  // A refusal whose plan no longer has a button here (the plan was read again after it, and the page
  // now draws another layout) keeps its words on the page rather than vanishing with the card's footer.
  const strandedRefusal =
    refusal !== null &&
    refusal.tier !== "portal" &&
    !(open.has(refusal.tier) && offerFor(capabilities.plans, refusal.tier, interval) !== undefined)
      ? refusal.refusal
      : null;

  const choose = (tier: string) => {
    setRefusal(null);
    leave({ kind: "subscription", tier, interval }, tier).catch((error: unknown) => {
      if (error instanceof ApiError && error.code !== null && STALE_PLAN_CODES.has(error.code)) {
        void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
      }
      setRefusal({ tier, refusal: refusalOf(error, intl) });
    });
  };

  const openSettings = () => {
    setRefusal(null);
    leave({ kind: "portal" }, "portal").catch((error: unknown) => {
      setRefusal({ tier: "portal", refusal: refusalOf(error, intl) });
    });
  };

  return (
    <div className="eulen-settings-page">
      <div className="eulen-page eulen-plans">
        {notice === "cancelled" ? (
          <Banner
            tone="info"
            action={
              <Button variant="ghost" size="sm" onClick={() => setReturnNotice(null)}>
                {t("toast.close")}
              </Button>
            }
          >
            {t("billing.cancelled")}
          </Banner>
        ) : null}
        {lead === null ? null : <p className="eulen-page-lead">{lead}</p>}
        {strandedRefusal === null ? null : (
          <Banner tone="failure">
            <span
              role="alert"
              lang={strandedRefusal.language ?? undefined}
              dir={strandedRefusal.language === null ? undefined : "auto"}
            >
              {strandedRefusal.message}
            </span>
          </Banner>
        )}

        {tiers.length === 0 ? (
          <StateMessage tone="unavailable" title={t("plans.unavailable")} />
        ) : (
          <>
            <SegmentedControl
              aria-label={t("plans.interval.label")}
              value={interval}
              onValueChange={(next) => {
                if (next === "year" || next === "month") {
                  void navigate({ to: "/plans", search: { interval: next }, replace: true });
                }
              }}
            >
              <Segment value="year">{t("plans.interval.year")}</Segment>
              <Segment value="month">{t("plans.interval.month")}</Segment>
            </SegmentedControl>

            <ul className="eulen-plans-list">
              {ordered.map((tier) => {
                const offer = offerFor(capabilities.plans, tier, interval);
                const name = planName(intl, tier);
                const primary = tier === emphasized;
                const label =
                  standing === "paused" && tier === capabilities.held_tier
                    ? t("plans.resume", { plan: name })
                    : t("plans.choose", { plan: name });
                const failed = refusal?.tier === tier ? refusal.refusal : null;
                return (
                  <li key={tier} className="eulen-plans-item">
                    <Card variant={primary ? "filled" : "outline"} className="eulen-plan-card">
                      <CardHeader>
                        {/* oxlint-disable-next-line jsx-a11y/heading-has-content -- CardTitle fills the heading with its children. */}
                        <CardTitle render={<h2 />}>
                          <bdi>{name}</bdi>
                        </CardTitle>
                        {tier === current ? (
                          <Badge variant="primary">{t("plans.current")}</Badge>
                        ) : null}
                      </CardHeader>
                      <CardContent>
                        {offer === undefined ? (
                          <p className="eulen-plan-price-missing">
                            {t(
                              interval === "year"
                                ? "plans.notOffered.year"
                                : "plans.notOffered.month",
                            )}
                          </p>
                        ) : (
                          <p className="eulen-plan-price">
                            <span className="eulen-plan-amount">
                              {t(interval === "year" ? "plans.price.year" : "plans.price.month", {
                                amount: formatMoney(intl, offer.amount, offer.currency),
                              })}
                            </span>
                            {/* Yearly, the backend's per-month figure; monthly, its per-day one. Never
                                worked out here: absent, the line is left out. */}
                            {interval === "year" ? (
                              offer.monthly_equivalent === undefined ? null : (
                                <span className="eulen-plan-daily">
                                  {t("plans.monthly", {
                                    monthly: formatMoney(
                                      intl,
                                      offer.monthly_equivalent,
                                      offer.currency,
                                    ),
                                  })}
                                </span>
                              )
                            ) : (
                              <span className="eulen-plan-daily">
                                {t("plans.daily", {
                                  daily: formatMoney(intl, offer.daily_equivalent, offer.currency),
                                })}
                              </span>
                            )}
                          </p>
                        )}
                        {rows.length > 0 ? (
                          <Facts
                            className="eulen-plan-includes"
                            aria-label={t("plans.includes", { plan: name })}
                            facts={rows.map((row) => ({
                              id: row.id,
                              label: row.label,
                              value: row.values[tier],
                            }))}
                          />
                        ) : null}
                      </CardContent>
                      {open.has(tier) && offer !== undefined ? (
                        <CardFooter>
                          <Button
                            variant={primary ? "primary" : "secondary"}
                            loading={leaving === tier}
                            loadingLabel={t("plans.opening")}
                            disabled={leaving !== null && leaving !== tier}
                            onClick={() => choose(tier)}
                          >
                            {label}
                          </Button>
                          {failed === null ? null : (
                            <p
                              className="eulen-plan-refusal"
                              role="alert"
                              lang={failed.language ?? undefined}
                              dir={failed.language === null ? undefined : "auto"}
                            >
                              {failed.message}
                            </p>
                          )}
                        </CardFooter>
                      ) : null}
                    </Card>
                  </li>
                );
              })}
            </ul>

            {standing === "paying" ? (
              <div className="eulen-plans-billing">
                <Button
                  variant="outline"
                  loading={leaving === "portal"}
                  loadingLabel={t("plans.opening")}
                  onClick={openSettings}
                >
                  {t("plan.billing.open")}
                </Button>
                {refusal?.tier === "portal" ? (
                  <p className="eulen-plan-refusal" role="alert">
                    {refusal.refusal.message}
                  </p>
                ) : null}
              </div>
            ) : open.size === 0 ? null : (
              <p className="eulen-settings-note eulen-plans-note">{t("plans.payNote")}</p>
            )}
          </>
        )}

        {standing === "idle" ? <p className="eulen-settings-note">{t("plans.idleLine")}</p> : null}
        <p>
          <LinkButton href="/plan#activation-key" render={renderLink}>
            {t("plans.keyLink")}
          </LinkButton>
        </p>
      </div>
    </div>
  );
}
