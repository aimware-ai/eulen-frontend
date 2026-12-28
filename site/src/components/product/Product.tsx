import { type ComponentType, type ReactNode, useId, useMemo, useRef } from "react";
import { useIntl } from "react-intl";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { comparisonRows } from "../../../../src/features/billing/compare";
import { BILLING_MESSAGES } from "../../../../src/features/billing/messages";
import { planName } from "../../../../src/features/billing/words";
import type { PublishedPlans } from "../../../../src/features/capabilities/api";
import { I18nProvider } from "../../../../src/lib/i18n/I18nProvider";
import { MESSAGES } from "../../../../src/lib/i18n/messages";
import type { SiteLocale } from "../../locales";
import { Action } from "../action/Action";
import { Contents, useCurrentPart } from "../contents/Contents";
import type { MarkedWords } from "../institutions/Institutions";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { tiersShown } from "../pricing/cards";
import { type PricingState, usePricing } from "../pricing/published";
import { type IncludesRule, inclusion, rowValues } from "./plans";
import {
  ChatShowcase,
  CourseShowcase,
  DashboardShowcase,
  GroupShowcase,
  ReaderShowcase,
  SessionShowcase,
  TasksShowcase,
  WriterShowcase,
} from "./showcases";
import "../home/home.css";
import "./product.css";

/** The chapters, in the page's order; each id is its address on the page (`/product#writer`). */
export const CHAPTERS = [
  "chat",
  "library",
  "writer",
  "flashcards",
  "courses",
  "dashboard",
  "tasks",
  "groups",
] as const;

export type ChapterId = (typeof CHAPTERS)[number];

/** One fact a student can check; `note` names the detail a plan note under it is about. */
export interface SpecificWords {
  id: string;
  title: string;
  text: string;
  note?: string;
}

export interface ChapterWords {
  name: string;
  /** The line the header's Product panel gives it. */
  purpose: string;
  lead: string;
  specifics: readonly SpecificWords[];
}

export interface ProductWords {
  heading: MarkedWords;
  lead: string;
  start: string;
  plans: string;
  onThisPage: string;
  chapters: Record<ChapterId, ChapterWords>;
  also: {
    name: string;
    /** `keys`: a keyboard shortcut, read left to right in either language. */
    items: readonly { title: string; text: string; keys?: string }[];
  };
}

export interface ProductLinks {
  signUp: string;
  pricing: string;
}

export interface ProductProps {
  locale: SiteLocale;
  words: ProductWords;
  /** Product's sentences with values in them (plans, notes), merged over the app's catalogs. */
  messages: Readonly<Record<string, string>>;
  links: ProductLinks;
  /** The `eulen-backend` origin the plans are read from. */
  apiOrigin: string | undefined;
  /** The closing band the site's pages end with. */
  closing: ReactNode;
}

/** What each chapter shows, and which plans it is in, by the backend's matrix (plans.ts). */
const CHAPTER_PARTS: Record<
  ChapterId,
  { showcase: ComponentType<{ locale: SiteLocale }>; rule: IncludesRule }
> = {
  chat: { showcase: ChatShowcase, rule: "every" },
  library: { showcase: ReaderShowcase, rule: "every" },
  writer: { showcase: WriterShowcase, rule: "every" },
  flashcards: { showcase: SessionShowcase, rule: "cardSets" },
  courses: { showcase: CourseShowcase, rule: "every" },
  dashboard: { showcase: DashboardShowcase, rule: "dashboard" },
  tasks: { showcase: TasksShowcase, rule: "tasks" },
  groups: { showcase: GroupShowcase, rule: "groupMembership" },
};

/**
 * The details whose plans differ within a chapter, by `chapter.specific`: the plans that include it, or,
 * for deep research, what each plan has of it, in the app's comparison's own words.
 */
const NOTES: Readonly<Record<string, { rule: IncludesRule; row?: "deepResearch" }>> = {
  "chat.thinking": { rule: "deepest" },
  "chat.research": { rule: "deepResearch", row: "deepResearch" },
  "chat.council": { rule: "council" },
  "writer.decide": { rule: "writerDrafting" },
  "writer.feedback": { rule: "writerDrafting" },
  "writer.sheets": { rule: "sheetsAndSlides" },
  "flashcards.made": { rule: "cardGeneration" },
  "dashboard.recap": { rule: "weeklyRecap" },
  "dashboard.memory": { rule: "every" },
  "groups.invite": { rule: "groupCreation" },
};

/**
 * Product (docs/design/52-site-product.md): each part of Eulen a student can use in the app today, in
 * a chapter of its own: its name, the plans that include it, read from `GET /v1/plans` when the page
 * loads, a lead, a demonstration and the specifics a student can check, each detail that differs by
 * plan saying which plans have it. Contents stay beside the chapters while they scroll, the one being
 * read marked. Eulen speaks. A pen marks the page: the promise underlined, each chapter's number
 * written by hand, the plans a part isn't in struck through, a star before each of the smaller parts,
 * and, under the pointer, a ring round Search's keys.
 */
export function Product({ locale, words, messages, links, apiOrigin, closing }: ProductProps) {
  const catalog = useMemo(
    () => ({ ...MESSAGES[locale], ...BILLING_MESSAGES[locale], ...messages }),
    [locale, messages],
  );
  return (
    <I18nProvider locale={locale} messages={catalog}>
      <ProductPage
        locale={locale}
        words={words}
        links={links}
        apiOrigin={apiOrigin}
        closing={closing}
      />
    </I18nProvider>
  );
}

function ProductPage({ locale, words, links, apiOrigin, closing }: Omit<ProductProps, "messages">) {
  const intl = useIntl();
  const root = useRef<HTMLElement>(null);
  const heading = useId();
  const { state } = usePricing(apiOrigin);
  const current = useCurrentPart(useMemo(() => [...CHAPTERS, "also"], []));
  const contents = [
    ...CHAPTERS.map((id, position) => ({
      id,
      label: words.chapters[id].name,
      number: intl.formatNumber(position + 1),
    })),
    { id: "also", label: words.also.name },
  ];

  return (
    <article ref={root} className="product" aria-labelledby={heading}>
      <PenMarks root={root} />

      <header className="product-head">
        <div className="product-head-text">
          <h1 id={heading} className="product-heading">
            {words.heading.before}
            <span {...penMark("underline", { delay: 400 })}>{words.heading.marked}</span>
            {words.heading.after}
          </h1>
          <p className="product-lead">{words.lead}</p>
          <div className="product-actions">
            <Action variant="primary" href={links.signUp}>
              {words.start}
            </Action>
            <Action variant="outline" href={links.pricing}>
              {words.plans}
            </Action>
          </div>
        </div>
        <EulenCharacter state="idle" className="product-eulen" />
      </header>

      <div className="product-body">
        <Contents label={words.onThisPage} items={contents} current={current} />

        <div className="product-chapters">
          {CHAPTERS.map((id, position) => (
            <Chapter
              key={id}
              id={id}
              number={position + 1}
              locale={locale}
              words={words.chapters[id]}
              state={state}
            />
          ))}
          <Also words={words.also} />
        </div>
      </div>

      {closing}
    </article>
  );
}

function Chapter({
  id,
  number,
  locale,
  words,
  state,
}: {
  id: ChapterId;
  number: number;
  locale: SiteLocale;
  words: ChapterWords;
  state: PricingState;
}) {
  const name = useId();
  const { showcase: Showcase, rule } = CHAPTER_PARTS[id];
  return (
    <section id={id} className="product-chapter" aria-labelledby={name}>
      <div className="product-chapter-head">
        <span
          className="product-chapter-number"
          aria-hidden="true"
          {...penMark("numeral", { digit: number })}
        />
        <h2 id={name} className="product-chapter-name">
          {words.name}
        </h2>
        <p className="product-chapter-purpose">{words.purpose}</p>
      </div>
      <IncludedIn state={state} rule={rule} />
      <p className="product-lead">{words.lead}</p>
      <div className="product-stage" data-chapter={id}>
        <Showcase locale={locale} />
      </div>
      <ul className="product-specifics">
        {words.specifics.map((specific) => (
          <li key={specific.id} className="product-specific">
            <h3 className="product-specific-title">{specific.title}</h3>
            <p className="product-text">{specific.text}</p>
            {specific.note === undefined ? null : (
              <PlanNote state={state} note={specific.note} at={NOTES[`${id}.${specific.id}`]} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The plans a chapter is in: all of them named, those it isn't in struck through by the pen, with the
 * same said in words for assistive technology. While the plans load, the line keeps its place; if they
 * can't be read, or the matrix doesn't say, it is left out rather than guessed.
 */
function IncludedIn({ state, rule }: { state: PricingState; rule: IncludesRule }) {
  const intl = useIntl();
  const t = (id: string, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  if (state.kind === "failed") return null;
  if (state.kind === "loading") {
    return (
      <div className="product-plans" aria-hidden="true" data-loading="">
        <span className="product-plans-label">{t("site.product.included")}</span>
        <span className="product-plans-list">
          {[0, 1, 2, 3].map((slot) => (
            <span key={slot} className="product-plan product-plan-placeholder" />
          ))}
        </span>
      </div>
    );
  }
  const marks = inclusion(state.published, rule);
  if (marks === null) return null;
  const included = marks.filter((mark) => mark.included).map((mark) => planName(intl, mark.tier));
  if (included.length === 0) return null;
  const said =
    included.length === marks.length
      ? t("site.product.includedEvery")
      : t("site.product.includedSaid", {
          plans: intl.formatList(included, { type: "conjunction" }),
        });
  return (
    <div className="product-plans">
      <p className="home-visually-hidden">{said}</p>
      <span className="product-plans-label" aria-hidden="true">
        {t("site.product.included")}
      </span>
      <span className="product-plans-list" aria-hidden="true">
        {marks.map((mark, index) => (
          <span
            key={mark.tier}
            className="product-plan"
            data-included={mark.included ? "" : undefined}
            dir="ltr"
            {...(mark.included ? {} : penMark("strike", { delay: 200 + index * 140 }))}
          >
            {planName(intl, mark.tier)}
          </span>
        ))}
      </span>
    </div>
  );
}

/** Which plans have one detail of a chapter, in a line under it; nothing while loading or unknown. */
function PlanNote({
  state,
  note,
  at,
}: {
  state: PricingState;
  note: string;
  at: { rule: IncludesRule; row?: "deepResearch" } | undefined;
}) {
  const intl = useIntl();
  if (state.kind !== "ready" || at === undefined) return null;
  const text = noteText(intl, state.published, note, at);
  if (text === null) return null;
  if (typeof text === "string") return <p className="product-note">{text}</p>;
  return (
    <div className="product-note">
      <p>{text.label}</p>
      <ul className="product-note-values">
        {text.values.map((value) => (
          <li key={value}>{value}</li>
        ))}
      </ul>
    </div>
  );
}

function noteText(
  intl: ReturnType<typeof useIntl>,
  published: PublishedPlans,
  label: string,
  at: { rule: IncludesRule; row?: "deepResearch" },
): string | { label: string; values: string[] } | null {
  const t = (id: string, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  if (at.row !== undefined) {
    const tiers = tiersShown(published);
    const rows = comparisonRows(intl, published, tiers, "plus");
    const values = rowValues(published, rows, at.row, at.rule);
    if (values === null) return null;
    return {
      label,
      values: values.map(({ tier, value }) =>
        t("site.product.note.value", { plan: planName(intl, tier), value }),
      ),
    };
  }
  const marks = inclusion(published, at.rule);
  if (marks === null) return null;
  const included = marks.filter((mark) => mark.included).map((mark) => planName(intl, mark.tier));
  if (included.length === 0) return null;
  if (included.length === marks.length) return t("site.product.note.every", { label });
  return t("site.product.note", {
    label,
    plans: intl.formatList(included, { type: "conjunction" }),
  });
}

/** The smaller parts, briefly, each with a star in the margin. */
function Also({ words }: { words: ProductWords["also"] }) {
  const name = useId();
  return (
    <section id="also" className="product-chapter product-also" aria-labelledby={name}>
      <h2 id={name} className="product-chapter-name">
        {words.name}
      </h2>
      <ul className="product-also-list">
        {words.items.map((item, index) => (
          <li key={item.title} className="product-also-item" data-also={index}>
            <span
              className="product-also-star"
              aria-hidden="true"
              {...penMark("star", { delay: index * 160 })}
            />
            <h3 className="product-specific-title">{item.title}</h3>
            <p className="product-text">{item.text}</p>
            {item.keys === undefined ? null : (
              <p className="product-keys" dir="ltr">
                <kbd
                  className="product-kbd"
                  {...penMark("ring", { when: "hover", trigger: `[data-also="${index}"]` })}
                >
                  {item.keys}
                </kbd>
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
