import { createContext, type ReactNode, useContext } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { BarChart } from "../../components/bar-chart";
import { Button, ButtonLink, LinkButton } from "../../components/button";
import { firstDayOfWeek, instantOf } from "../../components/date-picker/calendar-date";
import { Disclosure } from "../../components/disclosure";
import { Facts } from "../../components/facts";
import { ItemHighlight } from "../../components/highlight/ItemHighlight";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { useOnline } from "../../lib/network/online";
import { AllowanceMeters } from "../billing/AllowanceMeters";
import { useCapabilities, useUsage } from "../capabilities";
import { when } from "../cards/format";
import { RouterAnchor, useRouterAnchor } from "../chat/anchor";
import { type ActiveCourse, languageOf, nameIn } from "../courses/api";
import { useActiveCourses } from "../courses/queries";
import type { Exam } from "../exams/api";
import { daysAway, examDay } from "../exams/format";
import { useMe } from "../preferences/usePreferences";
import { useTaskCapabilities } from "../tasks/queries";
import type {
  CourseDue,
  CourseRef,
  Dashboard,
  Deadline,
  Finding,
  Recap,
  RecentThread,
  Streak,
} from "./api";
import { DashboardI18n } from "./DashboardI18n";
import type { MessageId } from "./messages";
import { useDashboard } from "./queries";
import { studyWeeks } from "./weeks";
import "./dashboard.css";

type Translate = (id: MessageId, values?: Record<string, string | number>) => string;

function useTranslate(): Translate {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/**
 * The Dashboard (33-dashboard.md): the student's own day at its head, then what needs them now, what
 * they were doing, how their studying has gone and their allowance, each a band of the page (§7).
 * Every figure is the backend's; a section with nothing real in it is absent, not shown empty
 * (blueprint §4.4, §17.1: "quiet when normal", D3).
 */
export function DashboardScreen() {
  return (
    <DashboardI18n>
      <DashboardPage />
    </DashboardI18n>
  );
}

function DashboardPage() {
  const t = useTranslate();
  const intl = useIntl();
  const online = useOnline();
  const dashboard = useDashboard();
  const capabilities = useCapabilities();
  const renderLink = useRouterAnchor();
  const data = dashboard.data;

  const error = dashboard.error;
  // Refused even after a dashboard was shown (the plan changed in another tab): the refusal wins.
  const refused = error instanceof ApiError && error.code === "not_entitled";
  if (data === undefined || refused) {
    if (error !== null) {
      if (refused) {
        // Paused on a plan that has it: nothing is lost (blueprint §10.5). Otherwise: not in this plan.
        // Which of the two is the plan's to say: until it is read, nothing is said rather than a guess.
        if (capabilities.data === undefined && capabilities.isPending) {
          return (
            <Page busy>
              <output className="eulen-visually-hidden">{t("dashboard.loading")}</output>
              <Placeholder variant="lines" count={3} />
            </Page>
          );
        }
        const paused = capabilities.data?.dormant === true;
        return (
          <Page>
            <StateMessage
              tone="unavailable"
              character={paused ? "sleeping" : undefined}
              title={t(paused ? "dashboard.paused.title" : "dashboard.notInPlan.title")}
              description={t(paused ? "dashboard.paused.body" : "dashboard.notInPlan.body")}
              action={
                <ButtonLink
                  href={paused ? "/plan" : "/plans"}
                  render={renderLink}
                  variant="outline"
                >
                  {t(paused ? "app.plan" : "composerControls.seePlans")}
                </ButtonLink>
              }
            />
          </Page>
        );
      }
      const offline = !online || (error instanceof ApiError && error.kind === "network");
      return (
        <Page>
          <StateMessage
            tone={offline ? "unavailable" : "failure"}
            character="failed"
            title={t(offline ? "dashboard.offline" : "dashboard.failed")}
            reference={offline ? null : error instanceof ApiError ? error.correlationId : null}
            action={
              offline ? undefined : (
                <Button variant="outline" onClick={() => void dashboard.refetch()}>
                  {t("chat.tryAgain")}
                </Button>
              )
            }
          />
        </Page>
      );
    }
    // Offline with nothing read: TanStack Query waits for the connection rather than failing, so say so.
    if (!online) {
      return (
        <Page>
          <StateMessage tone="unavailable" title={t("dashboard.offline")} />
        </Page>
      );
    }
    // The bands' places while the page reads (§7), under their rules; nothing is named until it is read.
    return (
      <Page busy>
        <output className="eulen-visually-hidden">{t("dashboard.loading")}</output>
        <div className="eulen-dashboard-section">
          <Placeholder variant="lines" count={2} />
        </div>
        <div className="eulen-dashboard-section">
          <Placeholder variant="rows" count={2} />
        </div>
        <div className="eulen-dashboard-pair">
          <div className="eulen-dashboard-section">
            <Placeholder variant="lines" count={4} />
          </div>
          <div className="eulen-dashboard-section">
            <Placeholder variant="block" ratio={16 / 9} />
          </div>
        </div>
      </Page>
    );
  }

  const fresh = isNew(data);
  return (
    <ReadAt value={dashboard.dataUpdatedAt}>
      <Page>
        {online ? null : (
          <Banner tone="warning">
            {t("dashboard.offline.stale", {
              time: intl.formatTime(Date.parse(data.generated_at), { timeStyle: "short" }),
            })}
          </Banner>
        )}
        <Dateline today={data.activity.today} />
        {fresh ? <Welcome /> : null}
        <UpNext data={data} />
        {data.recent_threads.length > 0 ? <Continue threads={data.recent_threads} /> : null}
        <WorkingIn />
        {fresh ? null : <StudyDays streak={data.streak} data={data} />}
        {/* The last band: the week's recap beside the allowance where there is room (§7). */}
        <div className="eulen-dashboard-pair">
          {data.latest_recap === null ? (
            fresh ? null : (
              <Section id="eulen-dashboard-recap" title={t("dashboard.recap")}>
                <p className="eulen-dashboard-muted">{t("dashboard.recap.none")}</p>
              </Section>
            )
          ) : (
            <RecapSection recap={data.latest_recap} />
          )}
          <Allowance />
        </div>
      </Page>
    </ReadAt>
  );
}

/**
 * A student with nothing yet: no answered question ever, no conversation, nothing due, no recap, no
 * task's deadline or finding. The page invites the first step instead of showing empty sections (D4).
 */
export function isNew(data: Dashboard): boolean {
  return (
    data.streak.last_active_day === null &&
    data.recent_threads.length === 0 &&
    data.cards_due === 0 &&
    data.latest_recap === null &&
    data.upcoming_exams.length === 0 &&
    data.upcoming_deadlines.length === 0 &&
    data.monitoring_results.length === 0
  );
}

function Page({ busy = false, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div className="eulen-settings-page eulen-dashboard-page" aria-busy={busy || undefined}>
      <div className="eulen-dashboard-body">{children}</div>
    </div>
  );
}

/** A band of the page: a hairline whose start is in ink, its name, then what it holds (§7). */
function Section({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={
        className === undefined ? "eulen-dashboard-section" : `eulen-dashboard-section ${className}`
      }
      aria-labelledby={id}
    >
      <h2 className="eulen-dashboard-heading" id={id}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * The page's head: the student's own day, as the backend counts it for the streak and the weeks, so
 * "Including today" and "Due in 3 days" below are read against the same day (§7). Its weekday in ink,
 * the date after it in the quieter tone, as one date for assistive technology.
 */
function Dateline({ today }: { today: string }) {
  const intl = useIntl();
  const parts = intl.formatDateToParts(Date.parse(`${today}T12:00:00Z`), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (
    <p className="eulen-dashboard-dateline">
      <time dateTime={today}>
        {parts.map((part, index) =>
          part.type === "weekday" ? (
            // The parts of one date never reorder: their place is their identity.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index} className="eulen-dashboard-weekday">
              {part.value}
            </span>
          ) : (
            part.value
          ),
        )}
      </time>
    </p>
  );
}

function Welcome() {
  const t = useTranslate();
  const renderLink = useRouterAnchor();
  return (
    <StateMessage
      tone="empty"
      title={t("dashboard.empty.title")}
      description={t("dashboard.empty.body")}
      character="idle"
      action={
        <ButtonLink href="/" render={renderLink} variant="primary">
          {t("dashboard.empty.start")}
        </ButtonLink>
      }
    />
  );
}

/** A course's name in the interface's language (the catalogue's own, never translated). */
function useCourseName(): (course: CourseRef) => string {
  const intl = useIntl();
  const locale = languageOf(intl);
  return (course) => nameIn(locale, course);
}

/**
 * What needs the student now: cards due, and which course each is in; deadlines; what their tasks
 * found (§6.1, §6.1.1).
 */
function UpNext({ data }: { data: Dashboard }) {
  const t = useTranslate();
  const full = data.access === "full";
  // Tasks' own count says whether a Max student has any standing task; only then is silence normal.
  const tasks = useTaskCapabilities(full);
  const invite =
    full &&
    data.upcoming_deadlines.length === 0 &&
    data.monitoring_results.length === 0 &&
    tasks.data !== undefined &&
    tasks.data.standing === 0;
  const due = data.cards_due > 0;
  const byCourse = data.courses_due.length > 0;
  const deadlines = data.upcoming_exams.length + data.upcoming_deadlines.length > 0;
  const findings = data.monitoring_results.length > 0;
  if (!due && !deadlines && !findings && !invite) return null;
  return (
    <Section id="eulen-dashboard-next" title={t("dashboard.next")}>
      <div className="eulen-dashboard-next">
        {due ? <CardsDue count={data.cards_due} /> : null}
        {byCourse || deadlines || findings || invite ? (
          <div className="eulen-dashboard-groups">
            {byCourse ? <DueByCourse courses={data.courses_due} /> : null}
            {deadlines ? (
              <ComingUp exams={data.upcoming_exams} deadlines={data.upcoming_deadlines} />
            ) : null}
            {findings ? <Findings findings={data.monitoring_results} /> : null}
            {invite ? <TasksInvite /> : null}
          </div>
        ) : null}
      </div>
    </Section>
  );
}

/** Cards due: the page's lead and its one emphasized action, by size and place rather than a box (D10). */
function CardsDue({ count }: { count: number }) {
  const t = useTranslate();
  const renderLink = useRouterAnchor();
  return (
    <div className="eulen-dashboard-lead">
      <p className="eulen-dashboard-lead-title">{t("dashboard.cards.due", { count })}</p>
      <p className="eulen-dashboard-lead-body">{t("dashboard.cards.body")}</p>
      <div className="eulen-dashboard-lead-action">
        <ButtonLink
          href="/cards/review"
          render={renderLink}
          variant="primary"
          size="lg"
          aria-label={t("dashboard.cards.reviewLabel")}
        >
          {t("dashboard.cards.review")}
        </ButtonLink>
      </div>
    </div>
  );
}

/**
 * A named set of entries to choose among, under the sliding highlight (09-motion.md §4.10, D31), as
 * the rail's conversations are. The highlight stands beside the list: a list holds only its items.
 */
function Entries({
  className,
  children,
  ...name
}: { className: string; children: ReactNode } & (
  { "aria-label": string } | { "aria-labelledby": string }
)) {
  return (
    <div className="eulen-dashboard-options">
      <ItemHighlight items=".eulen-dashboard-entry-link" className="eulen-dashboard-highlight" />
      <ul className={className} {...name}>
        {children}
      </ul>
    </div>
  );
}

/** An entry that is one link: its words, and a quiet line of when under them, below a hairline. */
function Entry({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <li className="eulen-dashboard-entry">
      <RouterAnchor href={href} className="eulen-dashboard-entry-link">
        <span className="eulen-dashboard-entry-title" dir="auto">
          {title}
        </span>
        <span className="eulen-dashboard-muted">{detail}</span>
      </RouterAnchor>
    </li>
  );
}

/**
 * When the Dashboard was read: relative times ("2 hours ago", "in 3 days") are measured from it, so a
 * row read again after a notification or a return to the tab is never said in the future (D14).
 */
const ReadAt = createContext(0);

function useClock() {
  const now = useContext(ReadAt);
  const timeZone = useMe().data?.timezone ?? undefined;
  return { now, timeZone };
}

/**
 * Which course each due review belongs to (§6.1.1): every course with cards due, the most due first,
 * each leading to a review of that course's cards alone. A set filed under no course is in the lead's
 * total and in no row here, so the rows never add up to more than the lead says.
 */
function DueByCourse({ courses }: { courses: readonly CourseDue[] }) {
  const t = useTranslate();
  const name = useCourseName();
  return (
    <div className="eulen-dashboard-group">
      <h3 className="eulen-dashboard-subheading" id="eulen-dashboard-due-courses">
        {t("dashboard.cards.courses")}
      </h3>
      <Entries className="eulen-dashboard-list" aria-labelledby="eulen-dashboard-due-courses">
        {courses.map((entry) => (
          <Entry
            key={entry.course.id}
            href={`/cards/review?course=${encodeURIComponent(entry.course.id)}`}
            title={name(entry.course)}
            detail={t("dashboard.cards.courseDue", { count: entry.due })}
          />
        ))}
      </Entries>
    </div>
  );
}

/** The exams the student saved, then what their tasks prepare for by a deadline (Max). */
function ComingUp({
  exams,
  deadlines,
}: {
  exams: readonly Exam[];
  deadlines: readonly Deadline[];
}) {
  const t = useTranslate();
  const intl = useIntl();
  const clock = useClock();
  const name = useCourseName();
  return (
    <div className="eulen-dashboard-group">
      <h3 className="eulen-dashboard-subheading" id="eulen-dashboard-deadlines">
        {t("dashboard.deadlines")}
      </h3>
      <Entries className="eulen-dashboard-list" aria-labelledby="eulen-dashboard-deadlines">
        {exams.map((exam) => (
          <Entry
            key={exam.id}
            href={exam.course === null ? "/courses" : `/courses/${exam.course.id}`}
            title={
              exam.course === null
                ? exam.title
                : t("dashboard.exam.of", {
                    course: isolate(name(exam.course)),
                    exam: isolate(exam.title),
                  })
            }
            detail={t("dashboard.exam.when", {
              day: examDay(intl, exam),
              away: daysAway(intl, exam),
            })}
          />
        ))}
        {deadlines.map((deadline) => (
          <Entry
            key={deadline.task_id}
            href={`/tasks/${encodeURIComponent(deadline.task_id)}`}
            title={deadline.instruction}
            detail={
              deadline.course === null
                ? t("dashboard.deadline.due", {
                    when: when(intl, deadline.due_at, clock.now, clock.timeZone),
                  })
                : t("dashboard.deadline.course", {
                    course: isolate(name(deadline.course)),
                    when: when(intl, deadline.due_at, clock.now, clock.timeZone),
                  })
            }
          />
        ))}
      </Entries>
    </div>
  );
}

/** Where a finding leads: the message it was written as, when the student may open it; else its task. */
export function findingHref(finding: Finding): string {
  if (finding.thread_id !== null && finding.message_id !== null) {
    return `/chat/${encodeURIComponent(finding.thread_id)}?at=${encodeURIComponent(finding.message_id)}`;
  }
  return `/tasks/${encodeURIComponent(finding.task_id)}`;
}

function Findings({ findings }: { findings: readonly Finding[] }) {
  const t = useTranslate();
  const intl = useIntl();
  const clock = useClock();
  return (
    <div className="eulen-dashboard-group">
      <h3 className="eulen-dashboard-subheading" id="eulen-dashboard-findings">
        {t("dashboard.findings")}
      </h3>
      <Entries className="eulen-dashboard-list" aria-labelledby="eulen-dashboard-findings">
        {findings.map((finding) => (
          <Entry
            key={`${finding.task_id}-${finding.finished_at}`}
            href={findingHref(finding)}
            title={finding.instruction}
            detail={t("dashboard.finding.found", {
              when: when(intl, finding.finished_at, clock.now, clock.timeZone),
            })}
          />
        ))}
      </Entries>
    </div>
  );
}

function TasksInvite() {
  const t = useTranslate();
  const renderLink = useRouterAnchor();
  return (
    <div className="eulen-dashboard-group eulen-dashboard-invite">
      <h3 className="eulen-dashboard-invite-title">{t("dashboard.tasks.title")}</h3>
      <p className="eulen-dashboard-invite-body">{t("dashboard.tasks.body")}</p>
      <div>
        <ButtonLink href="/tasks/new" render={renderLink} variant="outline">
          {t("dashboard.tasks.setUp")}
        </ButtonLink>
      </div>
    </div>
  );
}

/** The conversations to pick up, side by side across the page where there is room (§6.2, §7). */
function Continue({ threads }: { threads: readonly RecentThread[] }) {
  const t = useTranslate();
  const intl = useIntl();
  const clock = useClock();
  return (
    <Section id="eulen-dashboard-continue" title={t("dashboard.continue")}>
      <Entries className="eulen-dashboard-strip" aria-label={t("dashboard.continue.label")}>
        {threads.map((thread) => (
          <Entry
            key={thread.id}
            href={`/chat/${encodeURIComponent(thread.id)}`}
            title={thread.title ?? t("threadList.untitled")}
            detail={t("dashboard.continue.when", {
              when: when(intl, thread.last_activity_at, clock.now, clock.timeZone),
            })}
          />
        ))}
      </Entries>
    </Section>
  );
}

/** A calendar date the backend states (`YYYY-MM-DD`, the student's own day), in the interface's words. */
function dayWords(intl: ReturnType<typeof useIntl>, iso: string, withYear = false): string {
  return intl.formatDate(Date.parse(`${iso}T12:00:00Z`), {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

/** How many courses "Courses you're working in" shows: a band of the page, not the Courses list. */
const WORKING_IN = 6;

/**
 * "Courses you're working in" (§6.2.1): the courses the student's own work names, the most recently
 * worked on first — a conversation filed under one, a file added to it, a set made or reviewed in it.
 * Worked out from that activity alone, with nothing to enrol in; each leads to the course's page.
 *
 * Quiet when there is nothing (D3): absent until the student has worked in a course, for someone
 * Courses are not for (never asked), while it loads and if it cannot be read — the rest of the
 * page stands without it, and the Courses page has the whole list.
 */
function WorkingIn() {
  const t = useTranslate();
  const intl = useIntl();
  const clock = useClock();
  const name = useCourseName();
  const courses = useActiveCourses().data;
  if (courses === undefined || courses.length === 0) return null;
  const shown: readonly ActiveCourse[] = courses.slice(0, WORKING_IN);
  return (
    <Section id="eulen-dashboard-courses" title={t("dashboard.courses")}>
      <Entries className="eulen-dashboard-strip" aria-labelledby="eulen-dashboard-courses">
        {shown.map((entry) => (
          <Entry
            key={entry.course.id}
            href={`/courses/${encodeURIComponent(entry.course.id)}`}
            title={name(entry.course)}
            detail={t("dashboard.courses.when", {
              when: when(intl, entry.last_activity_at, clock.now, clock.timeZone),
            })}
          />
        ))}
      </Entries>
    </Section>
  );
}

/**
 * The streak as a plain fact, and the weeks behind it (§6.3, §6.4; D6, D7): where there is room the
 * weeks take the band's larger part, so how often is read before how long a run (§7).
 */
function StudyDays({ streak, data }: { streak: Streak; data: Dashboard }) {
  const t = useTranslate();
  const intl = useIntl();
  const weeks = studyWeeks(data.activity, firstDayOfWeek(intl.locale));
  const total = weeks?.reduce((sum, week) => sum + week.days, 0) ?? 0;
  let line: ReactNode = null;
  if (streak.days > 0) {
    line = (
      <>
        <p className="eulen-dashboard-figure">
          {t("dashboard.streak.days", { days: streak.days })}
        </p>
        <p className="eulen-dashboard-muted">
          {t(streak.active_today ? "dashboard.streak.today" : "dashboard.streak.yesterday")}
        </p>
      </>
    );
  } else if (streak.last_active_day !== null) {
    const thisYear = data.activity.today.slice(0, 4) === streak.last_active_day.slice(0, 4);
    line = (
      <p className="eulen-dashboard-strong">
        {t("dashboard.streak.last", { date: dayWords(intl, streak.last_active_day, !thisYear) })}
      </p>
    );
  }
  if (line === null && total === 0) return null;
  return (
    <Section id="eulen-dashboard-study" title={t("dashboard.study")}>
      <div className="eulen-dashboard-study">
        <div className="eulen-dashboard-streak">
          {line}
          <p className="eulen-dashboard-muted eulen-dashboard-rule">{t("dashboard.streak.rule")}</p>
        </div>
        {weeks === null || total === 0 ? null : (
          <BarChart
            title={t("dashboard.weeks.title")}
            data={weeks.map((week) => {
              // Numeric under the bar ("11/22", "٢٢/١١"): eight names fit a phone's width, where
              // Arabic, which has no short month names, would not. The bar's full name says the month.
              const date = intl.formatDate(instantOf(week.start), {
                day: "numeric",
                month: "numeric",
                timeZone: "UTC",
              });
              const long = intl.formatDate(instantOf(week.start), {
                day: "numeric",
                month: "long",
                timeZone: "UTC",
              });
              return {
                id: String(week.start),
                label: date,
                longLabel: week.current
                  ? t("dashboard.weeks.current")
                  : t("dashboard.weeks.week", { date: long }),
                value: week.days,
              };
            })}
            limit={7}
            ticks={[0, 7]}
            format={{ maximumFractionDigits: 0 }}
            summary={{ label: t("dashboard.weeks.total"), value: total }}
            empty={{ message: t("dashboard.weeks.empty") }}
          />
        )}
      </div>
    </Section>
  );
}

/** The week's recap: the paragraph first, and what it was written from one step away (§6.5; D8). */
function RecapSection({ recap }: { recap: Recap }) {
  const t = useTranslate();
  const intl = useIntl();
  const facts = recap.facts;
  const start = Date.parse(`${recap.week_start}T12:00:00Z`);
  const end = facts === null ? null : Date.parse(`${facts.week_end}T12:00:00Z`);
  const range =
    end === null || Number.isNaN(end)
      ? intl.formatDate(start, { day: "numeric", month: "long", timeZone: "UTC" })
      : intl.formatDateTimeRange(start, end, { day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <Section id="eulen-dashboard-recap" title={t("dashboard.recap")}>
      <div className="eulen-dashboard-recap">
        <p className="eulen-dashboard-muted">{range}</p>
        <p className="eulen-dashboard-recap-text" dir="auto" lang={recap.language ?? undefined}>
          {recap.summary}
        </p>
      </div>
      {facts === null ? null : (
        <Disclosure label={t("dashboard.recap.facts")}>
          <Facts
            className="eulen-dashboard-facts"
            facts={[
              {
                id: "days",
                label: t("dashboard.recap.daysStudied"),
                value: t("dashboard.recap.daysStudied.value", {
                  days: facts.days_studied,
                  total: 7,
                }),
              },
              facts.turns > 0 && {
                id: "turns",
                label: t("dashboard.recap.turns"),
                value: facts.turns,
              },
              facts.cards_reviewed > 0 && {
                id: "cards",
                label: t("dashboard.recap.cards"),
                value: facts.cards_reviewed,
              },
              facts.streak_days > 0 && {
                id: "streak",
                label: t("dashboard.recap.streak"),
                value: t("dashboard.streak.days", { days: facts.streak_days }),
              },
              facts.courses.length > 0 && {
                id: "courses",
                label: t("dashboard.recap.courses"),
                value: <Items items={facts.courses} />,
              },
              facts.topics.length > 0 && {
                id: "topics",
                label: t("dashboard.recap.topics"),
                value: <Items items={facts.topics} />,
              },
              facts.task_results.length > 0 && {
                id: "findings",
                label: t("dashboard.recap.findings"),
                value: <Items items={facts.task_results} />,
              },
              facts.milestones.length > 0 && {
                id: "milestones",
                label: t("dashboard.recap.milestones"),
                value: (
                  <Items
                    items={facts.milestones.map((days) => t("dashboard.streak.days", { days }))}
                  />
                ),
              },
            ]}
          />
        </Disclosure>
      )}
    </Section>
  );
}

/** Names a person or Eulen wrote (a thread's title, a task's words), each in its own direction. */
function Items({ items }: { items: readonly string[] }) {
  return (
    <ul className="eulen-dashboard-items">
      {items.map((item, index) => (
        // The same title can appear twice in a week; its place keeps the two apart.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={`${index}-${item}`} dir="auto">
          {item}
        </li>
      ))}
    </ul>
  );
}

/** The allowance, from the same query and words as Plan and usage (D5). */
function Allowance() {
  const t = useTranslate();
  const usage = useUsage();
  const renderLink = useRouterAnchor();
  return (
    <Section
      id="eulen-dashboard-allowance"
      title={t("plan.allowance")}
      className="eulen-dashboard-allowance"
    >
      {usage.data !== undefined ? (
        <AllowanceMeters usage={usage.data} />
      ) : usage.isError ? (
        <div className="eulen-dashboard-inline-failure" role="alert">
          <p>{t("dashboard.allowance.failed")}</p>
          <Button variant="outline" size="sm" onClick={() => void usage.refetch()}>
            {t("chat.tryAgain")}
          </Button>
        </div>
      ) : (
        <Placeholder variant="lines" count={3} />
      )}
      <div>
        <LinkButton href="/plan" render={renderLink} variant="secondary" size="sm">
          {t("dashboard.allowance.open")}
        </LinkButton>
      </div>
    </Section>
  );
}
