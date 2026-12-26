import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Avatar, AvatarGroup } from "../../../../src/components/avatar";
import { Button } from "../../../../src/components/button";
import { Composer } from "../../../../src/components/composer";
import {
  CouncilControl,
  DeepResearchControl,
  ThinkingControl,
} from "../../../../src/components/composer-controls";
import { UserMessage } from "../../../../src/components/message";
import { SourcePassage } from "../../../../src/components/source";
import { CardText } from "../../../../src/features/cards/CardText";
import { CARDS_MESSAGES } from "../../../../src/features/cards/messages";
import "../../../../src/features/cards/study.css";
import { COURSES_MESSAGES } from "../../../../src/features/courses/messages";
import { DASHBOARD_MESSAGES } from "../../../../src/features/dashboard/messages";
import { READER_MESSAGES } from "../../../../src/features/reader/messages";
import { TASKS_MESSAGES } from "../../../../src/features/tasks/messages";
import { WRITER_MESSAGES } from "../../../../src/features/writer/messages";
import "../../../../src/features/writer/writer.css";
import { isolate } from "../../../../src/lib/i18n/isolate";
import type { SiteLocale } from "../../locales";
import { CitedAnswer, Review } from "../home/showcases";
import { FeatureWords, ShowcaseFrame } from "../showcase/Frame";
import { PRODUCT_CONTENT, type TaskView } from "./content";

/*
 * Product's demonstrations (docs/design/52-site-product.md §4): one moment of each part of Eulen, drawn
 * with the app's own components, styles and words wherever the app has them as pieces (a message, an
 * answer, the composer and its controls, a study card, the Writer's review), and otherwise drawn here
 * in the app's tokens with the feature's own words, as Moments' Library is. Each is inert and hidden from
 * assistive technology: the chapter's words beside it say what it shows.
 */

const noop = () => undefined;

/** A window onto the app; `fixed` holds a set height its content is cut at (Chat, the Reader). */
function Window({
  locale,
  fixed = false,
  children,
}: {
  locale: SiteLocale;
  fixed?: boolean;
  children: ReactNode;
}) {
  return (
    <ShowcaseFrame
      locale={locale}
      className={fixed ? "product-window-stage product-window-fixed" : "product-window-stage"}
    >
      {children}
    </ShowcaseFrame>
  );
}

/** Chat: a question, the cited answer, the page it cites, and the composer with its three modes. */
export function ChatShowcase({ locale }: { locale: SiteLocale }) {
  const exchange = PRODUCT_CONTENT[locale].chat;
  return (
    <Window locale={locale} fixed>
      <div className="product-chat">
        <div className="product-thread">
          <UserMessage content={exchange.question} />
          <CitedAnswer exchange={exchange} />
          <div className="product-opened">
            <SourcePassage title={exchange.title} page={exchange.page} quote={exchange.quote} />
          </div>
        </div>
        <ChatComposer />
      </div>
    </Window>
  );
}

function ChatComposer() {
  const intl = useIntl();
  const level = (id: "none" | "low" | "high" | "max") => ({
    id,
    label: intl.formatMessage({ id: `composerControls.thinking.level.${id}` }),
  });
  return (
    <div className="product-composer">
      <Composer
        value=""
        onValueChange={noop}
        onSend={noop}
        onAttach={noop}
        controls={
          <>
            <ThinkingControl
              levels={[level("none"), level("low"), level("high"), level("max")]}
              value="high"
              onValueChange={noop}
            />
            <DeepResearchControl state="available" active={false} onActiveChange={noop} />
            <CouncilControl state="available" active={false} onActiveChange={noop} />
          </>
        }
      />
    </div>
  );
}

/** Library and Reader: a page of the student's reading, a passage selected, and what it can become. */
export function ReaderShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale} fixed>
      <FeatureWords catalog={READER_MESSAGES} locale={locale}>
        <ReaderPage locale={locale} />
      </FeatureWords>
    </Window>
  );
}

function ReaderPage({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const page = PRODUCT_CONTENT[locale].reader;
  const t = (id: string) => intl.formatMessage({ id });
  return (
    <div className="product-reader">
      <div className="product-reader-desk">
        <article className="product-reader-page">
          <p className="product-reader-running">
            <span>{page.title}</span>
            <span>{intl.formatNumber(page.page)}</span>
          </p>
          <p className="product-reader-text">
            {page.before}
            <mark className="product-reader-selected">{page.selected}</mark>
            {page.after}
          </p>
          <p className="product-reader-text product-reader-faint" aria-hidden="true">
            {page.before}
          </p>
        </article>
      </div>
      <div className="eulen-reader-selection product-reader-actions">
        <Button variant="secondary" size="sm">
          {t("reader.selection.ask")}
        </Button>
        <Button variant="ghost" size="sm">
          {t("reader.selection.explain")}
        </Button>
        <Button variant="ghost" size="sm">
          {t("reader.selection.card")}
        </Button>
        <Button variant="ghost" size="sm">
          {t("reader.selection.save")}
        </Button>
      </div>
    </div>
  );
}

/** Writer: a suggested change, waiting for the student's decision. */
export function WriterShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale}>
      <FeatureWords catalog={WRITER_MESSAGES} locale={locale}>
        <Review draft={PRODUCT_CONTENT[locale].draft} />
      </FeatureWords>
    </Window>
  );
}

/** Flashcards: a study session's card, its answer turned over, and the reading it goes back to. */
export function SessionShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale}>
      <FeatureWords catalog={CARDS_MESSAGES} locale={locale}>
        <SessionCard locale={locale} />
      </FeatureWords>
    </Window>
  );
}

function SessionCard({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const session = PRODUCT_CONTENT[locale].session;
  return (
    <div className="product-session">
      <div className="product-session-head">
        <span className="product-session-title">
          {intl.formatMessage({ id: "cards.session.title" })}
        </span>
        <span className="eulen-study-position">
          {intl.formatMessage({ id: "cards.study.positionSaid" }, { position: 4, total: 15 })}
        </span>
      </div>
      <p className="product-session-set">{session.set}</p>
      <article className="eulen-study-card" data-kind="flashcard">
        <CardText text={session.prompt} className="eulen-study-prompt" />
        <div className="eulen-study-answer">
          <CardText text={session.answer} />
        </div>
      </article>
      <div className="product-session-controls">
        <Button variant="outline">{intl.formatMessage({ id: "cards.study.missed" })}</Button>
        <Button variant="primary">{intl.formatMessage({ id: "cards.study.got" })}</Button>
      </div>
      <p className="product-session-reading">
        {intl.formatMessage(
          { id: "cards.session.reading" },
          { title: isolate(session.reading.title), page: session.reading.page },
        )}
      </p>
    </div>
  );
}

/** Courses: a course's topics with their ways in, and its exam, a week and a bit away. */
export function CourseShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale}>
      <FeatureWords catalog={COURSES_MESSAGES} locale={locale}>
        <Course locale={locale} />
      </FeatureWords>
    </Window>
  );
}

function Course({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const course = PRODUCT_CONTENT[locale].course;
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  return (
    <div className="product-course">
      <p className="product-course-name">{course.name}</p>
      <ul className="product-course-topics">
        {course.topics.map((topic, index) => (
          <li key={topic} className="product-course-topic">
            <span className="product-course-topic-name">{topic}</span>
            {index === 0 ? (
              <span className="product-course-ways">
                <Button variant="outline" size="xs">
                  {t("courses.topics.ask")}
                </Button>
                <Button variant="outline" size="xs">
                  {t("courses.topics.quiz")}
                </Button>
                <Button variant="outline" size="xs">
                  {t("courses.topics.teach")}
                </Button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="product-course-exam">
        <div className="product-course-exam-text">
          <span className="product-course-exam-title">{course.exam.title}</span>
          <span>{t("courses.next.exam", { days: course.exam.days })}</span>
          <span className="product-quiet">
            {t("courses.dates.cards.due", { due: course.exam.due })}
          </span>
        </div>
        <Button variant="secondary" size="sm">
          {t("courses.dates.calendar")}
        </Button>
      </div>
      <p className="product-quiet product-course-reminds">{t("courses.dates.calendar.reminds")}</p>
    </div>
  );
}

/** Dashboard: what is due in each course, the study session's offer, and the days in a row. */
export function DashboardShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale}>
      <FeatureWords catalog={DASHBOARD_MESSAGES} locale={locale}>
        <Dashboard locale={locale} />
      </FeatureWords>
    </Window>
  );
}

function Dashboard({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const view = PRODUCT_CONTENT[locale].dashboard;
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  return (
    <div className="product-dashboard">
      <section className="product-dashboard-card product-dashboard-due">
        <p className="product-dashboard-label">{t("dashboard.next")}</p>
        <p className="product-dashboard-big">{t("dashboard.cards.due", { count: view.due })}</p>
        <ul className="product-dashboard-courses">
          {view.courses.map((course) => (
            <li key={course.name}>
              <span>{course.name}</span>
              <span className="product-quiet">
                {t("dashboard.cards.courseDue", { count: course.due })}
              </span>
            </li>
          ))}
        </ul>
        <Button variant="primary" size="sm">
          {t("dashboard.cards.review")}
        </Button>
      </section>
      <section className="product-dashboard-card">
        <p className="product-dashboard-label">{t("dashboard.cards.session.title")}</p>
        <p className="product-quiet">{t("dashboard.cards.session.body")}</p>
        <Button variant="outline" size="sm">
          {t("dashboard.cards.session")}
        </Button>
      </section>
      <section className="product-dashboard-card">
        <p className="product-dashboard-label">{t("dashboard.study")}</p>
        <p className="product-dashboard-big">{t("dashboard.streak.days", { days: view.streak })}</p>
        <p className="product-quiet">{t("dashboard.streak.today")}</p>
      </section>
    </div>
  );
}

/** Tasks: three standing tasks, one of each kind, with when they run. */
export function TasksShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale}>
      <FeatureWords catalog={TASKS_MESSAGES} locale={locale}>
        <Tasks locale={locale} />
      </FeatureWords>
    </Window>
  );
}

function Tasks({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const time = ([hour, minute]: readonly [number, number]) =>
    intl.formatTime(new Date(2026, 0, 5, hour, minute), { hour: "numeric", minute: "2-digit" });
  const when = (task: TaskView) => {
    const at = task.when;
    if (at.id === "tasks.when.now") return intl.formatMessage({ id: at.id });
    if (at.id === "tasks.when.daily")
      return intl.formatMessage({ id: at.id }, { time: time(at.at) });
    return intl.formatMessage({ id: at.id }, { days: at.days, time: time(at.at) });
  };
  return (
    <ul className="product-tasks">
      {PRODUCT_CONTENT[locale].tasks.map((task) => (
        <li key={task.kind} className="product-task" data-kind={task.kind}>
          <span className="product-task-kind">
            {intl.formatMessage({ id: `tasks.kind.${task.kind}` })}
          </span>
          <span className="product-task-title">{task.title}</span>
          <span className="product-task-when">
            <span>{when(task)}</span>
            <span className="product-task-status" data-status={task.status}>
              {intl.formatMessage({ id: `tasks.status.${task.status}` })}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Study groups: who is in it, the conversations shared, and a card set to add a copy of. */
export function GroupShowcase({ locale }: { locale: SiteLocale }) {
  return (
    <Window locale={locale}>
      <FeatureWords catalog={CARDS_MESSAGES} locale={locale}>
        <Group locale={locale} />
      </FeatureWords>
    </Window>
  );
}

function Group({ locale }: { locale: SiteLocale }) {
  const intl = useIntl();
  const group = PRODUCT_CONTENT[locale].group;
  const t = (id: string, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  return (
    <div className="product-group">
      <div className="product-group-head">
        <span className="product-group-name">{group.name}</span>
        <AvatarGroup size="sm">
          {group.members.map((name) => (
            <Avatar key={name} name={name} />
          ))}
        </AvatarGroup>
      </div>
      <section className="product-group-part">
        <p className="product-dashboard-label">{t("groups.threads.heading")}</p>
        <ul className="product-group-list">
          {group.threads.map((thread) => (
            <li key={thread.title}>
              <span className="product-group-title">{thread.title}</span>
              <span className="product-quiet">
                {t("groups.threads.meta", { name: thread.by, date: thread.date })}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="product-group-part">
        <p className="product-dashboard-label">{t("cards.group.heading")}</p>
        <div className="product-group-set">
          <span>
            <span className="product-group-title">{group.set.title}</span>
            <span className="product-quiet">
              {t("cards.group.sharedBy", { name: group.set.by, date: group.set.date })}
            </span>
          </span>
          <Button variant="outline" size="sm">
            {t("cards.group.add")}
          </Button>
        </div>
      </section>
    </div>
  );
}
