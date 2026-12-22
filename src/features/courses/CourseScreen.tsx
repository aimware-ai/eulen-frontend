import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate } from "@tanstack/react-router";
import { ArrowLeft, ListChecks, MessageSquare } from "lucide-react";
import { type ReactNode, type RefObject, useMemo, useRef } from "react";
import { useIntl } from "react-intl";
import { AttachmentList } from "../../components/attachment";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, ButtonLink, LinkButton } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { DropZone } from "../../components/drop-zone";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { pickerAccept, useAttachmentCapabilities } from "../attachments";
import { CardsI18n } from "../cards/CardsI18n";
import { useDue, useSets } from "../cards/queries";
import { useRouterAnchor } from "../chat/anchor";
import { useCourseThreads } from "../conversation";
import { ExamDates } from "../exams/ExamDates";
import { useExams } from "../exams/queries";
import type { LibraryItem } from "../library/api";
import { useItemActions } from "../library/actions";
import { useCitationExport } from "../library/exports";
import { LibraryI18n } from "../library/LibraryI18n";
import { LibraryList } from "../library/LibraryList";
import { useCourseItems, useReadingItems } from "../library/queries";
import { uploadItem, useLibraryUploads, useUploadList } from "../library/uploads";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import { useCourseTasks } from "../tasks/queries";
import { type CourseDetail, languageOf, nameIn, otherName } from "./api";
import { CoursesI18n } from "./CoursesI18n";
import type { MessageId } from "./messages";
import { useCourse } from "./queries";
import "./courses.css";

/** A course page never selects Library items: selection is the Library's own. */
const NONE_SELECTED: ReadonlySet<string> = new Set();

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

/** A part of the course page: a heading, an optional action beside it, then its content. */
function Part({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="eulen-courses-section" aria-labelledby={id}>
      <div className="eulen-courses-part-head">
        <h3 className="eulen-courses-heading" id={id}>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A part's own failure, in place, with Try again: the rest of the page stays usable. */
function PartFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div className="eulen-courses-failure" role="alert">
      <span>{message}</span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t("courses.tryAgain")}
      </Button>
    </div>
  );
}

/** Loading the next page of a list: Show more, or its failure with Try again. */
function More({
  hasMore,
  loading,
  failed,
  onMore,
}: {
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onMore: () => void;
}) {
  const t = useT();
  if (failed) return <PartFailure message={t("courses.moreFailed")} onRetry={onMore} />;
  if (!hasMore) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="eulen-courses-more"
      loading={loading}
      onClick={onMore}
    >
      {t("courses.more")}
    </Button>
  );
}

/** One list of what the university publishes, closed until it is wanted. */
function FactList({ label, lines }: { label: string; lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <Disclosure label={label}>
      <ul className="eulen-courses-facts">
        {lines.map((line) => (
          <li key={line} dir="auto">
            {line}
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

/**
 * What the university itself publishes about the course (46-courses.md §4.3): what to take first, what it
 * covers, its books and how it is marked, with the page it came from. Each part only where there is one,
 * and nothing at all for a course its university says nothing of.
 */
function About({ course }: { course: CourseDetail }) {
  const t = useT();
  const locale = languageOf(useIntl());
  const { outline, prerequisites } = course;
  const source = outline?.source_url ?? "";
  if (outline === null && prerequisites.length === 0) return null;
  const description =
    locale === "ar"
      ? (outline?.description_ar ?? outline?.description_en)
      : (outline?.description_en ?? outline?.description_ar);
  return (
    <Part id="eulen-course-about" title={t("courses.about.title")}>
      {description == null ? null : (
        <p className="eulen-courses-prose" dir="auto">
          {description}
        </p>
      )}
      {prerequisites.length === 0 ? null : (
        <div className="eulen-courses-before">
          <span className="eulen-courses-label">{t("courses.about.prerequisites")}</span>
          {prerequisites.map((each) => {
            const { id, name_en, name_ar, code } = each;
            const name =
              name_en !== null && name_ar !== null ? nameIn(locale, { name_en, name_ar }) : code;
            if (name === null) return null;
            return id === null ? (
              <bdi key={name}>{name}</bdi>
            ) : (
              <Link key={id} to="/courses/$courseId" params={{ courseId: id }} dir="auto">
                {name}
              </Link>
            );
          })}
        </div>
      )}
      {outline === null ? null : (
        <div>
          <FactList label={t("courses.about.topics")} lines={outline.topics} />
          <FactList label={t("courses.about.outcomes")} lines={outline.outcomes} />
          <FactList
            label={t("courses.about.assessment")}
            lines={outline.assessment.map(({ name, percent }) =>
              t("courses.about.assessment.part", { name, percent }),
            )}
          />
          <FactList label={t("courses.about.textbooks")} lines={outline.textbooks} />
        </div>
      )}
      {!/^https?:/.test(source) ? null : (
        <p className="eulen-courses-hint">
          <LinkButton href={source} target="_blank" rel="noreferrer" size="sm">
            {t("courses.about.source")}
          </LinkButton>
        </p>
      )}
    </Part>
  );
}

/** Where a lecturer writes the course's exam: a chat that has the course, and the words to start one. */
function Exams({ courseId }: { courseId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <Part id="eulen-course-exams" title={t("courses.exams.title")}>
      <div className="eulen-courses-due">
        <span>{t("courses.exams.body")}</span>
        <ButtonLink
          href={`/?course=${courseId}&start=exam`}
          render={renderLink}
          variant="outline"
          size="sm"
          leadingIcon={<ListChecks strokeWidth={2} />}
        >
          {t("courses.exams.new")}
        </ButtonLink>
      </div>
    </Part>
  );
}

/** The student's files filed under the course: added here (dropped or chosen), read like the Library's. */
function Materials({
  courseId,
  teaching,
  scroller,
}: {
  courseId: string;
  teaching: boolean;
  scroller: RefObject<HTMLDivElement | null>;
}) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const queryClient = useQueryClient();
  const items = useCourseItems(courseId);
  const registryQuery = useAttachmentCapabilities();
  const registry = registryQuery.data;
  const uploads = useLibraryUploads();
  const onTheirWay = useUploadList(uploads).filter((upload) => upload.course === courseId);
  const actions = useItemActions();
  const exportCitations = useCitationExport();

  const list: LibraryItem[] = useMemo(() => {
    const seen = new Set<string>();
    const all: LibraryItem[] = [];
    for (const page of items.data?.pages ?? []) {
      for (const item of page.body) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        all.push(item);
      }
    }
    return all;
  }, [items.data]);

  useReadingItems(
    list
      .filter((item) => item.ingest_status === "pending" || item.ingest_status === "processing")
      .map((item) => item.id),
    queryClient,
  );

  let body: ReactNode;
  if (items.isPending) {
    body = <Placeholder variant="rows" count={3} />;
  } else if (items.isError && items.data === undefined) {
    body = (
      <PartFailure message={t("courses.materials.failed")} onRetry={() => void items.refetch()} />
    );
  } else if (list.length === 0 && onTheirWay.length === 0) {
    body = (
      <p className="eulen-courses-said">
        {t(teaching ? "courses.materials.empty.lecturer" : "courses.materials.empty")}
      </p>
    );
  } else {
    body = (
      <LibraryList
        items={list}
        scroller={scroller}
        hasMore={items.hasNextPage}
        loadingMore={items.isFetchingNextPage}
        moreFailed={items.isFetchNextPageError}
        onLoadMore={() => void items.fetchNextPage()}
        selecting={false}
        selected={NONE_SELECTED}
        onSelectedChange={() => undefined}
        onAsk={actions.askAbout}
        onExport={(item, format) => exportCitations({ kind: "item", id: item.id }, format)}
        onRemove={(item) => void actions.remove([item])}
      />
    );
  }

  return (
    <Part id="eulen-course-materials" title={t("courses.materials.title")}>
      {registryQuery.isError && registry === undefined ? (
        <Banner
          tone="warning"
          action={
            <Button variant="outline" size="sm" onClick={() => void registryQuery.refetch()}>
              {t("courses.tryAgain")}
            </Button>
          }
        >
          {t("courses.materials.unavailable")}
        </Banner>
      ) : (
        <DropZone
          onFiles={(files) => {
            if (registry !== undefined && files.length > 0) {
              uploads.add(files, registry.accepted, courseId);
            }
          }}
          accept={registry === undefined ? undefined : pickerAccept(registry.accepted)}
          disabled={registry === undefined}
          hint={t("courses.materials.hint")}
        />
      )}
      {onTheirWay.length > 0 ? (
        <div className="eulen-courses-uploads">
          <AttachmentList
            label={t("courses.uploads.title")}
            items={onTheirWay.map((upload) =>
              uploadItem(upload, intl, uploads.canRetry(upload.localId)),
            )}
            onRemove={(id) => uploads.remove(id)}
            onRetry={(id) => uploads.retry(id)}
          />
          {onTheirWay
            .filter((upload) => upload.stage === "existing" && upload.item !== null)
            .map((upload) => (
              <div key={upload.localId} className="eulen-courses-due">
                <span>
                  {intl.formatMessage(
                    { id: "courses.uploads.existing" },
                    { name: <bdi key="name">{upload.name}</bdi> },
                  )}
                </span>
                <ButtonLink
                  href={`/library/${encodeURIComponent(upload.item?.id ?? "")}`}
                  render={renderLink}
                  variant="outline"
                  size="sm"
                  onClick={() => uploads.remove(upload.localId)}
                >
                  {t("courses.uploads.open")}
                </ButtonLink>
              </div>
            ))}
        </div>
      ) : null}
      {body}
    </Part>
  );
}

/** The course's sets, with what is due across them and a review of only those. */
function Flashcards({ courseId }: { courseId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const sets = useSets({ course: courseId });
  const due = useDue(courseId);
  const all = (sets.data?.pages ?? []).flatMap((page) => page.body);
  const dueCount = due.data?.total_due ?? 0;

  let body: ReactNode;
  if (sets.isPending) body = <Placeholder variant="rows" count={2} />;
  else if (sets.isError && sets.data === undefined) {
    body = <PartFailure message={t("courses.cards.failed")} onRetry={() => void sets.refetch()} />;
  } else if (all.length === 0) {
    body = <p className="eulen-courses-said">{t("courses.cards.empty")}</p>;
  } else {
    body = (
      <>
        <ul className="eulen-courses-list">
          {all.map((set) => (
            <li key={set.id} className="eulen-courses-row">
              <Link
                to="/cards/$setId"
                params={{ setId: set.id }}
                className="eulen-courses-row-link"
              >
                <span className="eulen-courses-row-title" dir="auto">
                  {set.title}
                </span>
                <span className="eulen-courses-row-details">
                  <span>{t("courses.cards.count", { count: set.card_count })}</span>
                  {set.due_count > 0 ? (
                    <span>{t("courses.cards.due", { count: set.due_count })}</span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <More
          hasMore={sets.hasNextPage}
          loading={sets.isFetchingNextPage}
          failed={sets.isFetchNextPageError}
          onMore={() => void sets.fetchNextPage()}
        />
      </>
    );
  }

  return (
    <Part
      id="eulen-course-cards"
      title={t("courses.cards.title")}
      action={
        <ButtonLink
          href={`/cards/new?course=${courseId}`}
          render={renderLink}
          variant="ghost"
          size="sm"
        >
          {t("courses.cards.new")}
        </ButtonLink>
      }
    >
      {dueCount > 0 ? (
        <div className="eulen-courses-due">
          <span>{t("courses.cards.due", { count: dueCount })}</span>
          <ButtonLink
            href={`/cards/review?course=${courseId}`}
            render={renderLink}
            variant="primary"
            size="sm"
          >
            {t("courses.cards.review")}
          </ButtonLink>
        </div>
      ) : null}
      {body}
    </Part>
  );
}

/** The conversations filed under the course, newest first. */
function Conversations({ courseId }: { courseId: string }) {
  const t = useT();
  const intl = useIntl();
  const threads = useCourseThreads(courseId);
  const all = (threads.data?.pages ?? []).flatMap((page) => page.threads);

  let body: ReactNode;
  if (threads.isPending) body = <Placeholder variant="rows" count={2} />;
  else if (threads.isError && threads.data === undefined) {
    body = (
      <PartFailure message={t("courses.chats.failed")} onRetry={() => void threads.refetch()} />
    );
  } else if (all.length === 0) {
    body = <p className="eulen-courses-said">{t("courses.chats.empty")}</p>;
  } else {
    body = (
      <>
        <ul className="eulen-courses-list">
          {all.map((thread) => (
            <li key={thread.id} className="eulen-courses-row">
              <Link
                to="/chat/$threadId"
                params={{ threadId: thread.id }}
                className="eulen-courses-row-link"
              >
                <span className="eulen-courses-row-title" dir="auto">
                  {thread.title ?? t("courses.chats.untitled")}
                </span>
                <span className="eulen-courses-row-details">
                  <time dateTime={thread.last_activity_at}>
                    {intl.formatDate(thread.last_activity_at, { dateStyle: "medium" })}
                  </time>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <More
          hasMore={threads.hasNextPage}
          loading={threads.isFetchingNextPage}
          failed={threads.isFetchNextPageError}
          onMore={() => void threads.fetchNextPage()}
        />
      </>
    );
  }
  return (
    <Part id="eulen-course-chats" title={t("courses.chats.title")}>
      {body}
    </Part>
  );
}

/**
 * Exam preparation for the course (46-courses.md §4.3): a Max surface. On Max, set one up and see those
 * set up; paused, said so; on any other plan, said honestly what it is part of (founder, 2026-12-21).
 */
function ExamPreparation({ courseId }: { courseId: string }) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const access = surfaceAccess(useCapabilities().data, "agent_tasks");
  const tasks = useCourseTasks(courseId, access === "entitled" || access === "dormant");
  const all = (tasks.data?.pages ?? []).flatMap((page) => page.body);
  // Prepared for ahead of time, so the next exam that is not today: its date is already known.
  const next = useExams(courseId).data?.find((exam) => exam.days_left > 0);
  const known =
    next === undefined
      ? ""
      : `&date=${next.on_date}${next.at_time === null ? "" : `&time=${next.at_time.slice(0, 5)}`}`;

  if (access === undefined) return null;

  let body: ReactNode;
  if (access === "none") {
    body = (
      <div className="eulen-courses-due">
        <span>{t("courses.prep.notInPlan")}</span>
        <ButtonLink href="/plans" render={renderLink} variant="outline" size="sm">
          {t("courses.prep.seePlans")}
        </ButtonLink>
      </div>
    );
  } else {
    let list: ReactNode = null;
    if (tasks.isPending) list = <Placeholder variant="rows" count={1} />;
    else if (tasks.isError && tasks.data === undefined) {
      list = (
        <PartFailure message={t("courses.prep.failed")} onRetry={() => void tasks.refetch()} />
      );
    } else if (all.length > 0) {
      list = (
        <>
          <ul className="eulen-courses-list">
            {all.map((task) => (
              <li key={task.id} className="eulen-courses-row">
                <Link
                  to="/tasks/$taskId"
                  params={{ taskId: task.id }}
                  className="eulen-courses-row-link"
                >
                  <span className="eulen-courses-row-title" dir="auto">
                    {task.instruction}
                  </span>
                  {task.deadline_at === null ? null : (
                    <span className="eulen-courses-row-details">
                      {t("courses.prep.exam", {
                        date: intl.formatDate(task.deadline_at, {
                          dateStyle: "medium",
                          timeZone: task.timezone,
                        }),
                      })}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <More
            hasMore={tasks.hasNextPage}
            loading={tasks.isFetchingNextPage}
            failed={tasks.isFetchNextPageError}
            onMore={() => void tasks.fetchNextPage()}
          />
        </>
      );
    }
    body = (
      <>
        {access === "dormant" ? (
          <p className="eulen-courses-said">{t("courses.prep.dormant")}</p>
        ) : (
          <div className="eulen-courses-due">
            <span>{t("courses.prep.body")}</span>
            <ButtonLink
              href={`/tasks/new?course=${courseId}${known}`}
              render={renderLink}
              variant="outline"
              size="sm"
            >
              {t("courses.prep.new")}
            </ButtonLink>
          </div>
        )}
        {list}
      </>
    );
  }
  return (
    <Part id="eulen-course-prep" title={t("courses.prep.title")}>
      {body}
    </Part>
  );
}

function CoursePage({ courseId }: { courseId: string }) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const locale = languageOf(intl);
  const me = useMe().data;
  const course = useCourse(courseId);
  const teaching = me?.role === "lecturer";
  const scroller = useRef<HTMLDivElement>(null);

  const back = (
    <ButtonLink
      href="/courses"
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
      className="eulen-courses-back"
    >
      {t("courses.course.back")}
    </ButtonLink>
  );

  if (me !== undefined && !usesCourses(me)) return <Navigate to="/" replace />;

  let content: ReactNode;
  if (course.data === undefined && course.isError) {
    const missing = course.error instanceof ApiError && course.error.code === "not_found";
    content = (
      <StateMessage
        tone={missing ? "unavailable" : "failure"}
        character={missing ? "idle" : "failed"}
        title={missing ? t("courses.course.missing.title") : t("courses.course.failed")}
        {...(missing ? { description: t("courses.course.missing.body") } : {})}
        reference={course.error instanceof ApiError ? course.error.correlationId : null}
        headingLevel={2}
        {...(missing
          ? {}
          : {
              action: (
                <Button variant="outline" onClick={() => void course.refetch()}>
                  {t("courses.tryAgain")}
                </Button>
              ),
            })}
      />
    );
  } else if (course.data === undefined) {
    content = <Placeholder variant="lines" count={4} />;
  } else {
    const data = course.data;
    const name = nameIn(locale, data);
    const other = otherName(locale, data);
    const details = [
      // A course published in one language carries the same name in both.
      other === name ? null : other,
      data.code,
      nameIn(locale, data.university),
      data.credit_hours === null ? null : t("courses.hours", { hours: data.credit_hours }),
    ].filter((part): part is string => part !== null && part !== "");
    content = (
      <>
        <header className="eulen-courses-header">
          <div className="eulen-courses-heading-group">
            <h2 className="eulen-courses-title" dir="auto">
              {name}
            </h2>
            <p className="eulen-courses-row-details">
              {details.map((part) => (
                <span key={part} dir="auto">
                  {part}
                </span>
              ))}
              {data.withdrawn ? (
                <Badge variant="neutral" size="sm">
                  {t("courses.withdrawn")}
                </Badge>
              ) : null}
            </p>
          </div>
          <ButtonLink
            href={`/?course=${courseId}`}
            render={renderLink}
            variant="primary"
            leadingIcon={<MessageSquare strokeWidth={2} />}
          >
            {t("courses.course.ask")}
          </ButtonLink>
        </header>
        {data.withdrawn ? <Banner tone="info">{t("courses.course.withdrawn")}</Banner> : null}
        <About course={data} />
        <ExamDates courseId={courseId} />
        <Materials courseId={courseId} teaching={teaching} scroller={scroller} />
        {teaching ? <Exams courseId={courseId} /> : null}
        <Flashcards courseId={courseId} />
        <Conversations courseId={courseId} />
        {/* Preparing for an exam is for the one who sits it. */}
        {teaching ? null : <ExamPreparation courseId={courseId} />}
      </>
    );
  }

  return (
    <div ref={scroller} className="eulen-settings-page eulen-courses-page">
      <div className="eulen-courses-column">
        {back}
        {content}
      </div>
    </div>
  );
}

/**
 * `/courses/$courseId` (46-courses.md §4.3): one course, with what its university publishes of it and
 * what the person filed under it (materials, flashcards, conversations), and Ask about this course. A
 * student prepares for its exam here; a lecturer writes one.
 */
export function CourseScreen({ courseId }: { courseId: string }) {
  return (
    <LibraryI18n>
      <CardsI18n>
        <CoursesI18n>
          <CoursePage courseId={courseId} />
        </CoursesI18n>
      </CardsI18n>
    </LibraryI18n>
  );
}
