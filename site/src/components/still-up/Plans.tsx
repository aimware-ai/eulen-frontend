import { type FocusEvent, type PointerEvent, useId, useMemo, useRef } from "react";
import { createIntl } from "react-intl";
import { ADVERTISED_ALLOWANCE } from "../../../../src/features/billing/allowance";
import type { PublishedPlans } from "../../../../src/features/capabilities/api";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import { formatMoney } from "../../../../src/lib/i18n/money";
import type { CssVariables } from "../../../../src/lib/layout/css-variables";
import { appLink, type PlanInterval, planSignUp } from "../../app-links";
import type { SiteLocale } from "../../locales";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { usePricing } from "../pricing/published";
import { closedPath } from "./eye";
import { Headline } from "./Headline";
import { middleOf } from "./nearest";
import { useEyes } from "./use-eyes";
import { StartFree } from "./StartFree";
import { fill, number, type StillUpWords } from "./words";

/** The plans' names are fixed, in Latin script in both languages. */
const IDLE = "Idle";
/** The paid plans, smallest first. */
const LADDER = [
  { tier: "plus", name: "Plus" },
  { tier: "pro", name: "Pro" },
  { tier: "max", name: "Max" },
] as const;

/** How far Eulen's lids come down while a plan is pointed at: as awake as that plan has it. */
const LIDS: Readonly<Record<string, number>> = { idle: 1, plus: 0.56, pro: 0.22, max: 0 };

/** The shut pair's eyes, in its own drawing's units (its bars are 20 wide, as the open pairs' are). */
const SHUT = { hw: 11, hh: 22, line: 6 } as const;

/** The pen underlines what a plan allows while the pointer or the keyboard is anywhere on it. */
const WEIGHED = penMark("underline", { when: "hover", trigger: ".up-plan", scale: 1.3 });

/** A plan's price in the period the backend opens on, and per month when that period is a year. */
function priceOf(published: PublishedPlans, tier: string) {
  return published.plans.find(
    (plan) => plan.tier === tier && plan.interval === published.default_interval,
  );
}

function intervalOf(interval: string): PlanInterval {
  return interval === "month" ? "month" : "year";
}

/**
 * The plans as pairs of Eulen's eyes, each as tall as the allowance the founders set for it
 * (`ADVERTISED_ALLOWANCE`), and shut for the plan that has one answer. Prices come from the backend when
 * the page loads; without them the plans still say what they are, and the page says the prices are missing.
 */
export function Plans({
  locale,
  words,
  compare,
}: {
  locale: SiteLocale;
  words: StillUpWords["plans"];
  /** Where every plan's differences are listed. */
  compare: string;
}) {
  const id = useId();
  const page = useRef<HTMLElement>(null);
  const eyes = useEyes();
  const { state, retry } = usePricing(import.meta.env.VITE_API_URL);
  const intl = useMemo(() => createIntl({ locale: LOCALES[locale].intlLocale }), [locale]);

  const published = state.kind === "ready" ? state.published : null;
  const unpriced =
    published !== null && LADDER.every(({ tier }) => priceOf(published, tier) === undefined);

  /** The page has the plans but not what they cost: it says so, and offers to ask again. */
  const missing = state.kind === "failed" || unpriced;

  const attend = (plan: HTMLElement, tier: string) => {
    const lid = LIDS[tier] ?? 0;
    eyes.pose({ lidLeft: lid, lidRight: lid });
    eyes.lookAt({ kind: "at", point: () => middleOf(plan.querySelector(".up-plan-name")) });
  };
  const leave = () => {
    eyes.pose({ lidLeft: 0, lidRight: 0 });
    eyes.lookAt({ kind: "pointer" });
  };
  const attention = (tier: string) => ({
    onPointerEnter: (event: PointerEvent<HTMLElement>) => attend(event.currentTarget, tier),
    onFocus: (event: FocusEvent<HTMLElement>) => attend(event.currentTarget, tier),
    onPointerLeave: leave,
    onBlur: leave,
  });

  return (
    <section ref={page} id="plans" className="up-plans" aria-labelledby={`${id}-title`}>
      <PenMarks root={page} />
      <div className="up-plans-head">
        <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
        <p className="up-lead">{words.lead}</p>
      </div>
      <ul className="up-plans-list" aria-busy={state.kind === "loading"}>
        <li className="up-plan" {...attention("idle")}>
          <Bars times={0} />
          <h3 className="up-plan-name">
            <bdi dir="ltr">{IDLE}</bdi>
          </h3>
          <p className="up-plan-allowance">
            <span {...WEIGHED}>{words.idle.allowance}</span>
          </p>
          <p className="up-plan-price">{words.idle.price}</p>
          <p className="up-plan-says">{words.idle.says}</p>
          <StartFree locale={locale}>{words.start}</StartFree>
        </li>
        {LADDER.map(({ tier, name }) => {
          const times = ADVERTISED_ALLOWANCE[tier] ?? 1;
          const plan = published === null ? undefined : priceOf(published, tier);
          if (published !== null && !unpriced && plan === undefined) return null;
          return (
            <li key={tier} className="up-plan" {...attention(tier)}>
              <Bars times={times} />
              <h3 className="up-plan-name">
                <bdi dir="ltr">{name}</bdi>
              </h3>
              <p className="up-plan-allowance">
                <span {...WEIGHED}>
                  {fill(words[tier].allowance, { times: number(locale, times) })}
                </span>
              </p>
              <div className="up-plan-price">
                {state.kind === "loading" ? (
                  <p className="up-plan-waiting">
                    <span className="up-said">{words.loading}</span>
                  </p>
                ) : plan === undefined ? null : (
                  <>
                    <p>
                      {fill(plan.interval === "month" ? words.perMonth : words.perYear, {
                        price: formatMoney(intl, plan.amount, plan.currency),
                      })}
                    </p>
                    {plan.interval === "month" || plan.monthly_equivalent === undefined ? null : (
                      <p className="up-plan-monthly">
                        {fill(words.monthly, {
                          price: formatMoney(intl, plan.monthly_equivalent, plan.currency),
                        })}
                      </p>
                    )}
                  </>
                )}
              </div>
              <p className="up-plan-says">
                <Noted text={words[tier].says} />
              </p>
              <a
                className="up-link"
                href={
                  plan === undefined
                    ? appLink("/sign-up", locale, "/plans")
                    : planSignUp(locale, intervalOf(plan.interval))
                }
              >
                {fill(words.choose, { plan: name })}
              </a>
            </li>
          );
        })}
      </ul>
      <div className="up-plans-foot" data-asking="">
        <output className="up-plans-status">
          {!missing
            ? null
            : state.kind === "failed" && state.offline
              ? words.offline
              : words.failed}
        </output>
        <noscript>
          <p>{words.noScript}</p>
        </noscript>
        {missing ? (
          <button type="button" className="up-link" onClick={retry}>
            {words.retry}
          </button>
        ) : null}
        <a className="up-link" href={compare}>
          {words.compare}
        </a>
      </div>
    </section>
  );
}

/** Two eyes as tall as an allowance, or shut when there is none to speak of. */
function Bars({ times }: { times: number }) {
  if (times === 0) {
    const shut = (cx: number) => closedPath({ cx, cy: 0, hw: SHUT.hw, hh: SHUT.hh }, 0);
    return (
      <svg className="up-plan-shut" viewBox="-6 -8 92 30" aria-hidden="true" focusable="false">
        <path className="up-eye-line" d={shut(20)} strokeWidth={SHUT.line} />
        <path className="up-eye-line" d={shut(60)} strokeWidth={SHUT.line} />
      </svg>
    );
  }
  const height: CssVariables = { "--times": times };
  return (
    <div className="up-plan-eyes" style={height} aria-hidden="true">
      <span />
      <span />
    </div>
  );
}

/** What a plan says for itself, with what stands between brackets in it underlined by the pen. */
function Noted({ text }: { text: string }) {
  const [before = "", noted, after] = text.split(/[[\]]/);
  if (noted === undefined) return before;
  return (
    <>
      {before}
      <span className="up-plan-noted" {...penMark("underline", { delay: 400 })}>
        {noted}
      </span>
      {after}
    </>
  );
}
