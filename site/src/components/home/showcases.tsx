import { useIntl } from "react-intl";
import { Button } from "../../../../src/components/button";
import { AssistantMessage, UserMessage } from "../../../../src/components/message";
import { SourcePassage } from "../../../../src/components/source";
import { Answer } from "../../../../src/features/answer";
import { CardText } from "../../../../src/features/cards/CardText";
import { CARDS_MESSAGES } from "../../../../src/features/cards/messages";
import "../../../../src/features/cards/study.css";
import { WRITER_MESSAGES } from "../../../../src/features/writer/messages";
import "../../../../src/features/writer/writer.css";
import { isolate } from "../../../../src/lib/i18n/isolate";
import type { SiteLocale } from "../../locales";
import { citationMarkers } from "../hero-conversation/scenario";
import { FeatureWords, ShowcaseFrame } from "../showcase/Frame";
import { type CitedExchange, type DraftChange, HOME_CONTENT } from "./content";

/*
 * The windows of "How Eulen answers" and Languages (docs/design/41-site-bridge-and-page.md §2, §3): the
 * app's own components holding one moment each, inert and hidden from assistive technology, since the
 * words beside each say what it shows.
 */

/** An answer citing one passage of the student's reading, as the app draws it. */
export function CitedAnswer({ exchange }: { exchange: CitedExchange }) {
  return (
    <AssistantMessage>
      <Answer
        content={exchange.answer}
        citations={[
          {
            id: "c1",
            quote: exchange.quote,
            document_title: exchange.title,
            page: exchange.page,
            bbox: null,
            char_start: 0,
            char_end: exchange.quote.length,
          },
        ]}
        citationMarkers={citationMarkers(exchange.answer)}
      />
    </AssistantMessage>
  );
}

/** Every claim shows where it came from: the answer, and the passage its citation opens. */
export function CitedShowcase({ locale }: { locale: SiteLocale }) {
  const exchange = HOME_CONTENT[locale].cited;
  return (
    <ShowcaseFrame locale={locale} className="home-window-stage">
      <div className="home-thread">
        <CitedAnswer exchange={exchange} />
        <div className="home-opened home-reveal">
          <SourcePassage title={exchange.title} page={exchange.page} quote={exchange.quote} />
        </div>
      </div>
    </ShowcaseFrame>
  );
}

/** It says when it isn't sure: an answer that marks where the student's material stops. */
export function UnsureShowcase({ locale }: { locale: SiteLocale }) {
  const exchange = HOME_CONTENT[locale].unsure;
  return (
    <ShowcaseFrame locale={locale} className="home-window-stage">
      <div className="home-thread">
        <UserMessage content={exchange.question} />
        <div className="home-reveal">
          <CitedAnswer exchange={exchange} />
        </div>
      </div>
    </ShowcaseFrame>
  );
}

/** It drafts with you, never for you: Eulen's suggested change, waiting for the student's decision. */
export function DraftShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <ShowcaseFrame locale={locale} className="home-window-stage">
      <FeatureWords catalog={WRITER_MESSAGES} locale={locale}>
        <Review draft={HOME_CONTENT[locale].draft} />
      </FeatureWords>
    </ShowcaseFrame>
  );
}

/**
 * The Writer's review (`src/features/writer/Review.tsx`), drawn with its classes and words, holding one
 * suggested change: Home's, and Product's Writer (product/showcases.tsx).
 */
export function Review({ draft }: { draft: DraftChange }) {
  const intl = useIntl();
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  return (
    <section className="eulen-writer-review home-review">
      <div className="eulen-writer-review-bar">
        <div className="eulen-writer-review-heading">
          <h2 className="eulen-writer-review-title">{t("writer.review.title")}</h2>
          <p className="eulen-writer-review-asked" dir="auto">
            {t("writer.review.asked", { instruction: isolate(draft.instruction) })}
          </p>
          <p className="eulen-writer-muted">{t("writer.review.left", { count: 1 })}</p>
        </div>
      </div>
      <div className="eulen-writer-surface eulen-writer-readonly home-review-surface">
        <p>{draft.kept}</p>
        <fieldset className="eulen-writer-change">
          <legend className="eulen-writer-change-label">
            {t("writer.review.change", { n: 1, total: 1 })}
          </legend>
          <div className="eulen-writer-change-head">
            <div className="eulen-writer-change-actions">
              <Button variant="ghost" size="sm">
                {t("writer.review.reject")}
              </Button>
              <Button variant="ghost" size="sm">
                {t("writer.review.accept")}
              </Button>
            </div>
          </div>
          <div className="eulen-writer-change-body">
            <p>
              <del className="eulen-writer-del">{draft.removed}</del>
              <ins className="eulen-writer-ins home-reveal">{draft.added}</ins>
            </p>
          </div>
        </fieldset>
      </div>
    </section>
  );
}

/** From an answer to cards: the question and Eulen's cited answer, as the chat shows them. */
export function ExchangeShowcase({ locale }: { locale: SiteLocale }) {
  const exchange = HOME_CONTENT[locale].cited;
  return (
    <ShowcaseFrame locale={locale} className="home-window-stage">
      <div className="home-thread" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
        <UserMessage content={exchange.question} />
        <CitedAnswer exchange={exchange} />
      </div>
    </ShowcaseFrame>
  );
}

/**
 * From an answer to cards: the first card of the set made from that answer, as the app's study view
 * draws it, its answer turned over. The set is named after the reading the answer cites.
 */
export function CardsShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <ShowcaseFrame locale={locale} className="home-window-stage">
      <FeatureWords catalog={CARDS_MESSAGES} locale={locale}>
        <MadeCard locale={locale} />
      </FeatureWords>
    </ShowcaseFrame>
  );
}

function MadeCard({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const card = HOME_CONTENT[locale].card;
  return (
    <div className="home-study">
      <div className="home-study-head">
        <span className="home-study-set">{card.set}</span>
        <span className="eulen-study-position">
          {intl.formatMessage({ id: "cards.study.positionSaid" }, { position: 1, total: 6 })}
        </span>
      </div>
      <article className="eulen-study-card" data-kind="flashcard">
        <CardText text={card.prompt} className="eulen-study-prompt" />
        <div className="eulen-study-answer">
          <CardText text={card.answer} />
        </div>
      </article>
    </div>
  );
}
