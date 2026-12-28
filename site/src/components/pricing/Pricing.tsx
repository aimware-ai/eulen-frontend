import { type ReactNode, useId, useMemo, useRef, useSyncExternalStore } from "react";
import { useIntl } from "react-intl";
import { Tabs, TabsList, TabsTab } from "../../../../src/components/tabs";
import { comparisonRows, EMPHASIZED_TIER } from "../../../../src/features/billing/compare";
import { BILLING_MESSAGES } from "../../../../src/features/billing/messages";
import { planName } from "../../../../src/features/billing/words";
import type { PublishedPlans } from "../../../../src/features/capabilities/api";
import { I18nProvider } from "../../../../src/lib/i18n/I18nProvider";
import { MESSAGES } from "../../../../src/lib/i18n/messages";
import { formatMoney } from "../../../../src/lib/i18n/money";
import { type PlanInterval } from "../../app-links";
import type { SiteLocale } from "../../locales";
import { Action } from "../action/Action";
import { Questions } from "../home/Questions";
import type { QuestionsWords } from "../home/words";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { addsOver, FREE_TIER, includedIn, offer, periodShown, periods, tiersShown } from "./cards";
import { type PricingState, usePricing } from "./published";
import "../home/home.css";
import "./pricing.css";

export interface PricingLinks {
  /** Sign-up, for Idle. */
  signUp: string;
  /** Sign-up going on to the app's plans in the period chosen. */
  planSignUp: (interval: PlanInterval) => string;
  /** The app's activation, through sign-in. */
  activate: string;
  institutions: string;
}

export interface PricingProps {
  locale: SiteLocale;
  /** Pricing's own words, merged over the app's and the plans pages' catalogs. */
  messages: Readonly<Record<string, string>>;
  questions: QuestionsWords;
  links: PricingLinks;
  /** The `eulen-backend` origin the plans are read from. */
  apiOrigin: string | undefined;
  /** The closing band the site's pages end with. */
  closing: ReactNode;
}

/**
 * Pricing (docs/design/50-site-pricing.md): every plan's price and difference, read
 * from `GET /v1/plans` when the page loads, in the app's own words and by the app's own comparison rules
 * (`src/features/billing/compare.ts`), so the site and the app can never describe a plan differently.
 * The billing period lives in the address (`?interval=`), so a shared link shows the same prices. A pen
 * marks the page here and there: "Start free" underlined, Plus's name ringed as the plan most students
 * can choose, and, under the pointer, a plan's price underlined.
 */
export function Pricing({ locale, messages, questions, links, apiOrigin, closing }: PricingProps) {
  const catalog = useMemo(
    () => ({ ...MESSAGES[locale], ...BILLING_MESSAGES[locale], ...messages }),
    [locale, messages],
  );
  return (
    <I18nProvider locale={locale} messages={catalog}>
      <PricingPage questions={questions} links={links} apiOrigin={apiOrigin} closing={closing} />
    </I18nProvider>
  );
}

/*
 * The period the address asks for (`?interval=`). The server knows no address's query, so the
 * pre-rendered page shows the backend's default; the browser takes the address's over after hydration.
 * Choosing a period writes it back, so a shared link shows the same prices.
 */
const intervalListeners = new Set<() => void>();

function subscribeInterval(listener: () => void): () => void {
  intervalListeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    intervalListeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function askedInterval(): string | null {
  return new URLSearchParams(window.location.search).get("interval");
}

function chooseInterval(interval: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set("interval", interval);
  window.history.replaceState(window.history.state, "", url);
  for (const listener of intervalListeners) listener();
}

function PricingPage({
  questions,
  links,
  apiOrigin,
  closing,
}: Omit<PricingProps, "locale" | "messages">) {
  const intl = useIntl();
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const root = useRef<HTMLElement>(null);
  const heading = useId();
  const plansHeading = useId();
  const compareHeading = useId();
  const { state, retry } = usePricing(apiOrigin);
  const asked = useSyncExternalStore(subscribeInterval, askedInterval, () => null);
  const choose = chooseInterval;

  return (
    <article ref={root} className="pricing" aria-labelledby={heading}>
      <PenMarks root={root} />

      <header className="pricing-head">
        <h1 id={heading} className="pricing-heading">
          {t("site.pricing.heading")}
        </h1>
        <p className="home-lead">
          <span {...penMark("underline", { delay: 300 })}>{t("site.pricing.lead.marked")}</span>
          {t("site.pricing.lead.after")}
        </p>
      </header>

      <section className="pricing-plans" aria-labelledby={plansHeading}>
        <h2 id={plansHeading} className="home-visually-hidden">
          {t("site.pricing.plans")}
        </h2>
        <Plans state={state} asked={asked} choose={choose} retry={retry} links={links} />
        <div className="pricing-under">
          <p className="pricing-note">{t("site.pricing.payNote")}</p>
          <p className="pricing-ways">
            <a className="home-link" href={links.activate}>
              {t("site.pricing.key")}
            </a>
            <a className="home-link" href={links.institutions}>
              {t("site.pricing.institutions")}
            </a>
          </p>
        </div>
      </section>

      <section id="compare" className="pricing-compare" aria-labelledby={compareHeading}>
        <h2 id={compareHeading} className="home-heading">
          {t("site.pricing.compare")}
        </h2>
        {state.kind === "ready" ? (
          <Comparison published={state.published} />
        ) : (
          <p className="home-text">{t("site.pricing.compareLoading")}</p>
        )}
      </section>

      <div className="pricing-questions">
        <Questions words={questions} />
      </div>

      {closing}
    </article>
  );
}

/* ---------- The four plans and the period ---------- */

const LADDER = [FREE_TIER, "plus", "pro", "max"] as const;

function Plans({
  state,
  asked,
  choose,
  retry,
  links,
}: {
  state: PricingState;
  asked: string | null;
  choose: (interval: string) => void;
  retry: () => void;
  links: PricingLinks;
}) {
  const intl = useIntl();
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const published = state.kind === "ready" ? state.published : null;
  const interval = published === null ? null : periodShown(published, asked);
  const priced = published === null ? [] : periods(published);
  const tiers = useMemo(
    () => (published === null ? [...LADDER] : tiersShown(published)),
    [published],
  );
  // What each plan adds over the one before it; the first, with none before it, lists what it
  // includes on its own (the backend's matrix, as the comparison words it).
  const lists = useMemo(() => {
    if (published === null) return {};
    const rows = comparisonRows(intl, published, tiers, EMPHASIZED_TIER);
    const notIncluded = [
      intl.formatMessage({ id: "plans.value.notIncluded" }),
      intl.formatMessage({ id: "plans.value.research.none" }),
    ];
    const byTier: Record<string, { lead: string; items: { label: string; value: string }[] }> = {};
    const adds = addsOver(rows, tiers);
    tiers.forEach((tier, index) => {
      const before = tiers[index - 1];
      byTier[tier] =
        before === undefined
          ? {
              lead: intl.formatMessage(
                { id: "site.pricing.includes" },
                { plan: planName(intl, tier) },
              ),
              items: includedIn(rows, tier, notIncluded),
            }
          : {
              lead: intl.formatMessage(
                { id: "site.pricing.adds" },
                { plan: planName(intl, before) },
              ),
              items: adds[tier] ?? [],
            };
    });
    return byTier;
  }, [intl, published, tiers]);
  const currency = published?.plans[0]?.currency;
  const failed = state.kind === "failed";

  return (
    <>
      <div className="pricing-controls">
        {priced.length > 1 || published === null ? (
          <Tabs
            variant="segmented"
            value={interval ?? "year"}
            onValueChange={(next) => {
              if (typeof next === "string") choose(next);
            }}
          >
            <TabsList aria-label={t("plans.interval.label")}>
              <TabsTab value="year" disabled={published === null}>
                {t("plans.interval.year")}
              </TabsTab>
              <TabsTab value="month" disabled={published === null}>
                {t("plans.interval.month")}
              </TabsTab>
            </TabsList>
          </Tabs>
        ) : interval === null ? null : (
          <p className="pricing-period">
            {t(interval === "year" ? "plans.interval.year" : "plans.interval.month")}
          </p>
        )}
        {currency === undefined ? null : (
          <p className="pricing-currency">{t("site.pricing.currency", { currency })}</p>
        )}
      </div>

      <output className="pricing-status">
        {state.kind === "loading" ? (
          <span className="home-visually-hidden">{t("site.pricing.loading")}</span>
        ) : failed ? (
          <span className="pricing-status-message">
            {t(state.offline ? "site.pricing.offline" : "site.pricing.failed")}
            <button type="button" className="home-link pricing-retry" onClick={retry}>
              {t("site.pricing.tryAgain")}
            </button>
          </span>
        ) : priced.length === 0 ? (
          <span className="pricing-status-message">{t("site.pricing.unpriced")}</span>
        ) : (
          <span className="home-visually-hidden">{t("site.pricing.ready")}</span>
        )}
      </output>
      <noscript>
        <p className="pricing-status-message">{t("site.pricing.noScript")}</p>
      </noscript>

      <ul className="pricing-list">
        {tiers.map((tier) => {
          const name = planName(intl, tier);
          const emphasized = tier === EMPHASIZED_TIER;
          const list = lists[tier];
          return (
            <li
              key={tier}
              className="pricing-plan"
              data-tier={tier}
              data-emphasis={emphasized ? "" : undefined}
            >
              <h3 className="pricing-plan-name">
                <bdi dir="ltr" {...(emphasized ? penMark("ring", { delay: 500 }) : {})}>
                  {name}
                </bdi>
              </h3>
              {tier === FREE_TIER ? (
                <>
                  <p className="pricing-price">{t("site.pricing.free")}</p>
                  <p className="pricing-daily">{t("site.pricing.noCard")}</p>
                  <Action variant="outline" href={links.signUp} className="pricing-action">
                    {t("site.pricing.startFree")}
                  </Action>
                </>
              ) : (
                <PaidPrice
                  state={state}
                  published={published}
                  tier={tier}
                  name={name}
                  interval={interval}
                  emphasized={emphasized}
                  choose={choose}
                  links={links}
                />
              )}
              {list === undefined || list.items.length === 0 || failed ? null : (
                <div className="pricing-adds">
                  <p className="pricing-adds-lead">{list.lead}</p>
                  <ul className="pricing-adds-list">
                    {list.items.map((item) => (
                      <li key={item.label}>
                        <span className="pricing-adds-label">{item.label}</span>
                        <span className="pricing-adds-value">{item.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PaidPrice({
  state,
  published,
  tier,
  name,
  interval,
  emphasized,
  choose,
  links,
}: {
  state: PricingState;
  published: PublishedPlans | null;
  tier: string;
  name: string;
  interval: string | null;
  emphasized: boolean;
  choose: (interval: string) => void;
  links: PricingLinks;
}) {
  const intl = useIntl();
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  if (state.kind === "loading") {
    return (
      <>
        <p className="pricing-price" data-pending="">
          <span className="pricing-placeholder" />
        </p>
        <p className="pricing-daily" data-pending="">
          <span className="pricing-placeholder pricing-placeholder-small" />
        </p>
        <span className="pricing-action pricing-action-pending" aria-hidden="true" />
      </>
    );
  }
  if (state.kind === "failed" || published === null) return null;
  const card = offer(published, tier, interval);
  if (card.kind === "unpriced") return null;
  if (card.kind === "elsewhere") {
    return (
      <>
        <p className="pricing-missing">
          {t(interval === "year" ? "plans.notOffered.year" : "plans.notOffered.month")}
        </p>
        <button
          type="button"
          className="home-link pricing-other"
          onClick={() => choose(card.other)}
        >
          {t("site.pricing.seeOther", { interval: card.other })}
        </button>
      </>
    );
  }
  const { plan } = card;
  const period: PlanInterval = plan.interval === "month" ? "month" : "year";
  return (
    <>
      <p className="pricing-price">
        <span {...penMark("underline", { when: "hover", trigger: ".pricing-plan" })}>
          {t(period === "year" ? "plans.price.year" : "plans.price.month", {
            amount: formatMoney(intl, plan.amount, plan.currency),
          })}
        </span>
      </p>
      <p className="pricing-daily">
        {period === "year"
          ? plan.monthly_equivalent === undefined
            ? null
            : t("site.pricing.perMonth", {
                monthly: formatMoney(intl, plan.monthly_equivalent, plan.currency),
              })
          : t("plans.daily", { daily: formatMoney(intl, plan.daily_equivalent, plan.currency) })}
      </p>
      <Action
        variant={emphasized ? "accent" : "outline"}
        href={links.planSignUp(period)}
        className="pricing-action"
      >
        {t("plans.choose", { plan: name })}
      </Action>
    </>
  );
}

/* ---------- The comparison ---------- */

function Comparison({ published }: { published: PublishedPlans }) {
  const intl = useIntl();
  const tiers = tiersShown(published);
  const rows = comparisonRows(intl, published, tiers, EMPHASIZED_TIER);
  const caption = intl.formatMessage({ id: "site.pricing.compare" });
  return (
    <>
      <div className="pricing-table-scroll">
        <table className="pricing-table">
          <caption className="home-visually-hidden">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="home-visually-hidden">
                  {intl.formatMessage({ id: "site.pricing.comparePlan" })}
                </span>
              </th>
              {tiers.map((tier) => (
                <th
                  key={tier}
                  scope="col"
                  data-emphasis={tier === EMPHASIZED_TIER ? "" : undefined}
                >
                  <bdi dir="ltr">{planName(intl, tier)}</bdi>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                {tiers.map((tier) => (
                  <td key={tier}>{row.values[tier]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="pricing-rows">
        {rows.map((row) => (
          <div key={row.id} className="pricing-row">
            <dt>{row.label}</dt>
            {tiers.map((tier) => (
              <dd key={tier}>
                <span className="pricing-row-plan">
                  <bdi dir="ltr">{planName(intl, tier)}</bdi>
                </span>
                <span>{row.values[tier]}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </>
  );
}
