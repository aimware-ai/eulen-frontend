import { EyeOff, Download, LockKeyhole, NotebookPen } from "lucide-react";
import { type ReactNode, type RefObject, useId, useRef } from "react";
import { useIntl } from "react-intl";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { I18nProvider } from "../../../../src/lib/i18n/I18nProvider";
import { formatMoney } from "../../../../src/lib/i18n/money";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { Action } from "../action/Action";
import { EulenBridge } from "../bridge/EulenBridge";
import { FeatureWords } from "../showcase/Frame";
import { useSeenOnce } from "../showcase/seen";
import { ClosingLines } from "./ClosingLines";
import { ENZYME_PATHS, ENZYME_VIEW_BOX } from "./enzyme";
import {
  CardsShowcase,
  CitedShowcase,
  DraftShowcase,
  ExchangeShowcase,
  UnsureShowcase,
} from "./showcases";
import { type PlansState, usePublishedPlans } from "./plans";
import type {
  AnswersWords,
  ClosingWords,
  CommitmentsWords,
  HomeWords,
  InstitutionsWords,
  PlansWords,
  ReviseWords,
} from "./words";
import { Questions } from "./Questions";
import campus from "../../assets/institutions/campus-watercolor.webp";
import "./home.css";

/** Where Home's links lead: the site's own pages in the page's language, and the app. */
export interface HomeLinks {
  pricing: string;
  privacy: string;
  institutions: string;
  signUp: string;
  signIn: string;
}

export interface AfterMomentsProps {
  locale: SiteLocale;
  words: HomeWords;
  links: HomeLinks;
  /** The `eulen-backend` origin the plans are read from. */
  apiOrigin: string | undefined;
}

/**
 * Home after Moments (docs/design/41-site-bridge-and-page.md): Eulen's bridge out of the night, "How
 * Eulen answers" on Eulen's own color, then the morning, in which the rest of the page is read:
 * an answer turned into cards, plans, the commitments, institutions, questions and the closing
 * invitation.
 */
export function AfterMoments({ locale, words, links, apiOrigin }: AfterMomentsProps) {
  const answers = useRef<HTMLElement>(null);
  return (
    <>
      <EulenBridge next={answers} />
      <Answers locale={locale} words={words.answers} root={answers} />
      <div className="home-morning">
        <Revise locale={locale} words={words.revise} />
        <Plans locale={locale} words={words.plans} href={links.pricing} apiOrigin={apiOrigin} />
        <Commitments words={words.commitments} href={links.privacy} />
        <Institutions words={words.institutions} href={links.institutions} />
        <Questions words={words.questions} />
        <Closing words={words.closing} links={links} />
      </div>
    </>
  );
}

/* ---------- How Eulen answers: on Eulen's own color ---------- */

const BEHAVIORS = [
  { id: "cited", Showcase: CitedShowcase },
  { id: "unsure", Showcase: UnsureShowcase },
  { id: "drafts", Showcase: DraftShowcase },
] as const;

interface AnswersProps {
  locale: SiteLocale;
  words: AnswersWords;
  /** The section's element: the bridge leads into it. */
  root: RefObject<HTMLElement | null>;
}

function Answers({ locale, words, root }: AnswersProps) {
  const heading = useId();
  useSeenOnce(root, ".home-behavior", useReducedMotion());
  return (
    <section className="home-answers" ref={root} aria-labelledby={heading}>
      <header className="home-head">
        <h2 id={heading} className="home-heading">
          {words.heading}
        </h2>
        <p className="home-lead">{words.lead}</p>
      </header>
      <ol className="home-behaviors">
        {BEHAVIORS.map(({ id, Showcase }) => (
          <li key={id} className="home-behavior" data-behavior={id}>
            <h3 className="home-title">{words[id].title}</h3>
            <p className="home-text">{words[id].text}</p>
            <div className="home-window">
              <Showcase locale={locale} />
            </div>
          </li>
        ))}
      </ol>
      <div className="home-dawn" aria-hidden="true" />
    </section>
  );
}

/* ---------- From an answer to cards ---------- */

/**
 * An answer, and the cards made from it (docs/design/41-site-bridge-and-page.md §3): the question about
 * the enzyme and Eulen's cited answer, then the first card of the set made from that answer, in the
 * page's language. The enzyme the question is about is drawn in the margin above them.
 */
function Revise({ locale, words }: { locale: SiteLocale; words: ReviseWords }) {
  const heading = useId();
  const sides = [
    { id: "answer", label: words.answer, Showcase: ExchangeShowcase },
    { id: "cards", label: words.cards, Showcase: CardsShowcase },
  ] as const;
  return (
    <section className="home-revise" aria-labelledby={heading}>
      <header className="home-head">
        <h2 id={heading} className="home-heading">
          {words.heading}
        </h2>
        <p className="home-lead">{words.lead}</p>
      </header>
      <div className="home-pair">
        <svg className="home-enzyme" viewBox={ENZYME_VIEW_BOX} aria-hidden="true" focusable="false">
          {ENZYME_PATHS.map((path) => (
            <path key={path} d={path} />
          ))}
        </svg>
        {sides.map(({ id, label, Showcase }) => (
          <figure key={id} className="home-pair-side" data-side={id}>
            <div className="home-window">
              <Showcase locale={locale} />
            </div>
            <figcaption className="home-caption">{label}</figcaption>
          </figure>
        ))}
      </div>
      <ul className="home-facts">
        {words.facts.map((fact) => (
          <li key={fact.title} className="home-fact">
            <h3 className="home-fact-title">{fact.title}</h3>
            <p className="home-fact-text">{fact.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Plans: live from the backend ---------- */

/** The plans' names: fixed, in Latin script in both languages (22-plans-brief.md P8). */
const PLAN_NAMES: Readonly<Record<string, string>> = {
  idle: "Idle",
  plus: "Plus",
  pro: "Pro",
  max: "Max",
};

/** The ladder, for the names shown before the prices arrive or when they cannot. */
const LADDER = ["plus", "pro", "max"] as const;

/** The emphasized plan (decided by the founders, 2026-12-19). */
const EMPHASIZED = "plus";

function Plans({
  locale,
  words,
  href,
  apiOrigin,
}: {
  locale: SiteLocale;
  words: PlansWords;
  href: string;
  apiOrigin: string | undefined;
}) {
  const heading = useId();
  const state = usePublishedPlans(apiOrigin);
  const messages = {
    "site.plans.perYear": words.perYear,
    "site.plans.perMonth": words.perMonth,
    "site.plans.daily": words.daily,
    "site.plans.monthly": words.monthly,
  };
  return (
    <section className="home-plans" aria-labelledby={heading} aria-busy={state.kind === "loading"}>
      <header className="home-head home-head-row">
        <div>
          <h2 id={heading} className="home-heading">
            {words.heading}
          </h2>
          <p className="home-lead">{words.lead}</p>
        </div>
        <a className="home-link" href={href}>
          {words.compare}
        </a>
      </header>
      <I18nProvider locale={locale}>
        <FeatureWords catalog={{ en: messages, ar: messages }} locale={locale}>
          <PlanList state={state} words={words} href={href} />
        </FeatureWords>
      </I18nProvider>
    </section>
  );
}

function PlanList({ state, words, href }: { state: PlansState; words: PlansWords; href: string }) {
  const intl = useIntl();
  const priced =
    state.kind === "ready" ? state.plans.filter((plan) => plan.tier in PLAN_NAMES) : [];
  const rows: { tier: string; price: ReactNode; daily: ReactNode }[] =
    state.kind === "ready"
      ? priced.map((plan) => ({
          tier: plan.tier,
          price: intl.formatMessage(
            { id: plan.interval === "month" ? "site.plans.perMonth" : "site.plans.perYear" },
            { price: formatMoney(intl, plan.amount, plan.currency) },
          ),
          // Yearly, the backend's per-month figure; monthly, its per-day one. Never worked out here.
          daily:
            plan.interval === "month"
              ? intl.formatMessage(
                  { id: "site.plans.daily" },
                  { price: formatMoney(intl, plan.daily_equivalent, plan.currency) },
                )
              : plan.monthly_equivalent === undefined
                ? null
                : intl.formatMessage(
                    { id: "site.plans.monthly" },
                    { price: formatMoney(intl, plan.monthly_equivalent, plan.currency) },
                  ),
        }))
      : LADDER.map((tier) => ({ tier, price: null, daily: null }));
  const unavailable = state.kind === "ready" && priced.length === 0;
  return (
    <>
      <ul className="home-plan-list">
        <li className="home-plan" data-tier="idle">
          <h3 className="home-plan-name">
            <bdi dir="ltr">{PLAN_NAMES.idle}</bdi>
          </h3>
          <p className="home-plan-price">{words.free}</p>
          <p className="home-plan-daily">{words.noCard}</p>
        </li>
        {unavailable
          ? null
          : rows.map((row) => (
              <li
                key={row.tier}
                className="home-plan"
                data-tier={row.tier}
                data-emphasis={row.tier === EMPHASIZED ? "" : undefined}
              >
                <h3 className="home-plan-name">
                  <bdi dir="ltr">{PLAN_NAMES[row.tier]}</bdi>
                </h3>
                {state.kind === "loading" ? (
                  <p className="home-plan-price" data-pending="">
                    <span className="home-plan-placeholder" />
                  </p>
                ) : state.kind === "failed" ? null : (
                  <>
                    <p className="home-plan-price">{row.price}</p>
                    <p className="home-plan-daily">{row.daily}</p>
                  </>
                )}
              </li>
            ))}
      </ul>
      <output className="home-plan-status">
        {state.kind === "loading" ? (
          <span className="home-visually-hidden">{words.loading}</span>
        ) : state.kind === "failed" || unavailable ? (
          <>
            {state.kind === "failed" ? words.failed : words.unavailable}
            <a className="home-link" href={href}>
              {words.compare}
            </a>
          </>
        ) : null}
      </output>
    </>
  );
}

/* ---------- Your work stays yours ---------- */

const COMMITMENT_ICONS = [NotebookPen, Download, EyeOff, LockKeyhole] as const;

function Commitments({ words, href }: { words: CommitmentsWords; href: string }) {
  const heading = useId();
  return (
    <section className="home-commitments" aria-labelledby={heading}>
      <header className="home-head home-head-row">
        <h2 id={heading} className="home-heading">
          {words.heading}
        </h2>
        <a className="home-link" href={href}>
          {words.more}
        </a>
      </header>
      <ul className="home-commitment-list">
        {words.items.map((item, index) => {
          const Icon = COMMITMENT_ICONS[index] ?? NotebookPen;
          return (
            <li key={item.title} className="home-commitment">
              <Icon className="home-commitment-icon" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="home-fact-title">{item.title}</h3>
              <p className="home-fact-text">{item.text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Institutions: one band ---------- */

function Institutions({ words, href }: { words: InstitutionsWords; href: string }) {
  const heading = useId();
  return (
    <section className="home-institutions" aria-labelledby={heading}>
      <img
        className="home-institutions-art"
        src={campus}
        alt=""
        width={1600}
        height={1065}
        loading="lazy"
        decoding="async"
      />
      <div className="home-institutions-words">
        <h2 id={heading} className="home-heading">
          {words.heading}
        </h2>
        <p className="home-lead">{words.text}</p>
        <Action variant="accent" href={href}>
          {words.action}
        </Action>
      </div>
    </section>
  );
}

/* ---------- The closing: Eulen, and two lines drawn to the way in ---------- */

/** The closing invitation every page of the site ends with (About's too: about/About.tsx). */
export function Closing({
  words,
  links,
}: {
  words: ClosingWords;
  links: Pick<HomeLinks, "signUp" | "signIn">;
}) {
  const heading = useId();
  const root = useRef<HTMLElement>(null);
  return (
    <section ref={root} className="home-closing" aria-labelledby={heading}>
      <ClosingLines root={root} />
      <EulenCharacter state="idle" className="home-closing-eulen" />
      <h2 id={heading} className="home-closing-heading">
        {words.heading}
      </h2>
      <p className="home-lead">{words.text}</p>
      <div className="home-actions">
        <Action variant="accent" href={links.signUp} data-line-to="arrow">
          {words.primary}
        </Action>
        <Action variant="outline" href={links.signIn} data-line-to="star">
          {words.secondary}
        </Action>
      </div>
    </section>
  );
}
