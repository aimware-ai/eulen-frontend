import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { AttachmentList } from "../../../../src/components/attachment";
import { Button } from "../../../../src/components/button";
import { Composer } from "../../../../src/components/composer";
import { CouncilControl, DeepResearchControl } from "../../../../src/components/composer-controls";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { AssistantMessage, UserMessage } from "../../../../src/components/message";
import { SourcePassage } from "../../../../src/components/source";
import { Answer } from "../../../../src/features/answer";
import { CARDS_MESSAGES } from "../../../../src/features/cards/messages";
import { CardText } from "../../../../src/features/cards/CardText";
import "../../../../src/features/cards/study.css";
import type { SiteLocale } from "../../locales";
import { BRIDGE_SOURCE } from "../bridge/EulenBridge";
import { citationMarkers } from "../hero-conversation/scenario";
import { MARK_ATTRIBUTE } from "../scroll-path/notes-layout";
import { FeatureWords, ShowcaseFrame } from "../showcase/Frame";
import { MOMENT_CONTENT } from "./content";

/*
 * What each Moment's window shows (docs/design/40-site-moments.md §3): a real surface of Eulen, drawn
 * by the app's own components and styles, holding a moment of real use. Each is still once it has
 * played its one small live detail (moments.css). Drawings of the product: inert and hidden from
 * assistive technology; the row's words say what each shows.
 */

const noop = () => undefined;

function Frame({ locale, children }: { locale: SiteLocale; children: ReactNode }) {
  return (
    <ShowcaseFrame locale={locale} className="moment-window-stage">
      {children}
    </ShowcaseFrame>
  );
}

/** The night before an exam: a card from the student's own lecture, its answer turned over. */
export function ExamShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Frame locale={locale}>
      <FeatureWords catalog={CARDS_MESSAGES} locale={locale}>
        <ExamCard locale={locale} />
      </FeatureWords>
    </Frame>
  );
}

function ExamCard({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const content = MOMENT_CONTENT[locale].exam;
  return (
    <div className="moment-study">
      <div className="moment-study-head">
        <span className="moment-study-set">{content.set}</span>
        <span className="eulen-study-position">
          {intl.formatMessage({ id: "cards.study.positionSaid" }, { position: 3, total: 12 })}
        </span>
      </div>
      <article className="eulen-study-card" data-kind="flashcard">
        <CardText text={content.prompt} className="eulen-study-prompt" />
        <div className="eulen-study-answer moment-reveal">
          <CardText text={content.answer} />
        </div>
      </article>
      <div className="moment-study-controls">
        <Button variant="outline">{intl.formatMessage({ id: "cards.study.missed" })}</Button>
        <Button variant="primary">{intl.formatMessage({ id: "cards.study.got" })}</Button>
      </div>
    </div>
  );
}

/** A passage that won't make sense: the line, found in the student's reading, and explained. */
export function PassageShowcase({ locale }: { locale: SiteLocale }) {
  const content = MOMENT_CONTENT[locale].passage;
  return (
    <Frame locale={locale}>
      <div className="moment-thread">
        <div className="moment-passage moment-highlight" {...{ [MARK_ATTRIBUTE]: content.marked }}>
          <SourcePassage title={content.title} page={content.page} quote={content.quote} />
        </div>
        <AssistantMessage>
          <Answer
            content={content.answer}
            citations={[
              {
                id: "c1",
                quote: content.quote,
                document_title: content.title,
                page: content.page,
                bbox: null,
                char_start: 0,
                char_end: content.quote.length,
              },
            ]}
            citationMarkers={citationMarkers(content.answer)}
          />
        </AssistantMessage>
      </div>
    </Frame>
  );
}

/** An assignment due tomorrow: the student's own draft, and honest notes on it. */
export function AssignmentShowcase({ locale }: { locale: SiteLocale }) {
  const content = MOMENT_CONTENT[locale].assignment;
  return (
    <Frame locale={locale}>
      <div className="moment-thread">
        <UserMessage
          content={content.question}
          attachments={
            <AttachmentList
              items={[
                {
                  id: "draft",
                  name: content.file,
                  size: 48_128,
                  mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                  status: "ready",
                },
              ]}
            />
          }
        />
        <AssistantMessage>
          <div className="moment-reveal">
            <Answer content={content.answer} />
          </div>
        </AssistantMessage>
      </div>
    </Frame>
  );
}

/**
 * A question you'd rather not ask out loud: Eulen, awake late, and an empty composer. This Eulen is
 * where the bridge into the next section starts.
 */
export function UnaskedShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Frame locale={locale}>
      <NewChat />
    </Frame>
  );
}

function NewChat() {
  const intl = useIntl();
  return (
    <div className="moment-newchat">
      <div className="moment-newchat-welcome">
        <div className="moment-newchat-eulen" {...{ [BRIDGE_SOURCE]: "" }}>
          <EulenCharacter state="idle" size="large" />
        </div>
        <p className="moment-newchat-line">
          {intl.formatMessage({ id: "chat.newChat.lateNight.1" })}
        </p>
      </div>
      <Composer
        value=""
        onValueChange={noop}
        onSend={noop}
        onAttach={noop}
        controls={
          <>
            <DeepResearchControl state="available" active={false} onActiveChange={noop} />
            <CouncilControl state="available" active={false} onActiveChange={noop} />
          </>
        }
      />
    </div>
  );
}

/** Five courses, one week: one search across everything saved, and what it finds in each course. */
export function CoursesShowcase({ locale }: { locale: SiteLocale }) {
  const content = MOMENT_CONTENT[locale].courses;
  return (
    <Frame locale={locale}>
      <div className="moment-library">
        <div className="moment-library-search">
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="m13 13 4 4" />
          </svg>
          <span className="moment-library-query">{content.query}</span>
          <span className="moment-library-count">{content.count}</span>
        </div>
        <ul className="moment-library-results">
          {content.results.map((result) => (
            <li key={result.title} className="moment-library-row moment-stagger">
              <img
                className="moment-library-cover"
                src={result.cover}
                alt=""
                width={168}
                height={224}
                decoding="async"
              />
              <span className="moment-library-text">
                <span className="moment-library-title">{result.title}</span>
                <span className="moment-library-match">
                  {result.before}
                  <mark>{result.match}</mark>
                  {result.after}
                </span>
              </span>
              <span className="moment-library-course">{result.course}</span>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}
