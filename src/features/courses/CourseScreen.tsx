import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  CalendarPlus,
  ChevronDown,
  ListChecks,
  MessageSquare,
  Speech,
} from "lucide-react";
import { type ReactNode, type RefObject, useId, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { AttachmentList } from "../../components/attachment";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, ButtonLink, LinkButton } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { DropZone } from "../../components/drop-zone";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLinkItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { FreeAnswerUsed } from "../billing/FreeAnswer";
import { surfaceAccess, useCapabilities, useFreeAnswer } from "../capabilities";
import { pickerAccept, useAttachmentCapabilities } from "../attachments";
import { CardsI18n } from "../cards/CardsI18n";
import { useDue, useMissed, useNewCards, useSets } from "../cards/queries";
import { RouterAnchor, useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { useCourseThreads } from "../conversation";
import { type Draft, TEACH_BACK, useStartAsking } from "../drafts";
import { ExamDates, type ExamDatesHandle } from "../exams/ExamDates";
import { useExams } from "../exams/queries";
import type { LibraryItem } from "../library/api";
import { useItemActions } from "../library/actions";
import { useCitationExport } from "../library/exports";
import { LibraryI18n } from "../library/LibraryI18n";
import { LibraryList } from "../library/LibraryList";
import { useCourseItems, useReadingItems } from "../library/queries";
import {
  type LibraryUpload,
  uploadItem,
  useLibraryUploads,
  useUploadList,
} from "../library/uploads";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import { useCourseTasks } from "../tasks/queries";
import { type CourseDetail, courseLabel, languageOf, nameIn, otherName } from "./api";
import { createDocument } from "../writer/api";
import { refreshLists, useDocuments } from "../writer/queries";
import { CoursesI18n } from "./CoursesI18n";
import { NextStep } from "./NextStep";
import { More, Part, PartFailure, prepareHref, useT } from "./parts";
import { useActiveCourses, useCourse, useMyCourses } from "./queries";
import "./courses.css";

/** A course page never selects Library items: selection is the Library's own. */
const NONE_SELECTED: ReadonlySet<string> = new Set();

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
 * What asking about a topic is for: a student's learning, or a lecturer's exam; null where a question
 * would be refused, and the topics are only read.
 */
type TopicAsking = "learn" | "teach" | null;

/**
 * The course's topics (46-courses.md §4.3), each a way to start: asking about it, being quizzed on it or
 * explaining it to Eulen; for a lecturer, writing exam questions on it. What students should be able to do
 * by the end (`outcomes`) starts the same, but for asking: it is a thing to do, not one to be told. The words go into a new chat narrowed to the course,
 * for the person to read and send.
 */
function Topics({
  course,
  topics,
  asking,
  outcomes = false,
}: {
  course: CourseDetail;
  topics: readonly string[];
  asking: TopicAsking;
  outcomes?: boolean;
}) {
  const t = useT();
  const locale = languageOf(useIntl());
  const ask = useStartAsking();
  if (topics.length === 0) return null;
  const label = t(outcomes ? "courses.about.outcomes" : "courses.about.topics");
  if (asking === null) return <FactList label={label} lines={topics} />;
  const start = (words: string, skills?: Draft["skills"]) =>
    ask(
      words,
      { kind: "course", items: [{ id: course.id, label: courseLabel(locale, course) }] },
      skills,
    );
  return (
    <Disclosure label={label}>
      <ul className="eulen-courses-topics">
        {topics.map((topic) => (
          <li key={topic}>
            <Dropdown>
              <DropdownTrigger
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- DropdownTrigger fills the button with the topic.
                render={<button type="button" />}
                className="eulen-courses-topic"
              >
                <span dir="auto">{topic}</span>
                <ChevronDown strokeWidth={2} aria-hidden="true" />
              </DropdownTrigger>
              <DropdownContent align="start" width="14rem">
                {outcomes ? null : (
                  <DropdownItem
                    icon={<MessageSquare strokeWidth={2} />}
                    onClick={() => start(t("courses.topics.ask.text", { topic }))}
                  >
                    {t("courses.topics.ask")}
                  </DropdownItem>
                )}
                {asking === "learn" ? (
                  <DropdownItem
                    icon={<Speech strokeWidth={2} />}
                    onClick={() => start(t("courses.topics.teach.text", { topic }), TEACH_BACK)}
                  >
                    {t("courses.topics.teach")}
                  </DropdownItem>
                ) : null}
                {asking === "learn" ? (
                  <DropdownItem
                    icon={<ListChecks strokeWidth={2} />}
                    onClick={() => start(t("courses.topics.quiz.text", { topic }))}
                  >
                    {t("courses.topics.quiz")}
                  </DropdownItem>
                ) : (
                  <DropdownItem
                    icon={<ListChecks strokeWidth={2} />}
                    onClick={() => start(t("courses.topics.questions.text", { topic }))}
                  >
                    {t("courses.topics.questions")}
                  </DropdownItem>
                )}
              </DropdownContent>
            </Dropdown>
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
function About({ course, asking }: { course: CourseDetail; asking: TopicAsking }) {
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
          <Topics course={course} topics={outline.topics} asking={asking} />
          <Topics course={course} topics={outline.outcomes} asking={asking} outcomes />
          <FactList
            label={t("courses.about.assessment")}
            lines={outline.assessment.map(({ name, percent }) =>
              t("courses.about.assessment.part", { name: isolate(name), percent }),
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

/**
 * A file added here that the Library already had (46-courses.md §4.3): added to this course beside any
 * other it is in, or here already and left as it was.
 */
function ExistingUpload({
  upload,
  onSettled,
}: {
  upload: LibraryUpload;
  /** The notice has been answered: it can go. */
  onSettled: () => void;
}) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const { item, wasHere } = upload;
  if (item === null) return null;
  return (
    <output className="eulen-courses-due">
      <span>
        {intl.formatMessage(
          { id: wasHere ? "courses.uploads.here" : "courses.uploads.added" },
          { name: <bdi key="name">{upload.name}</bdi> },
        )}
      </span>
      <ButtonLink
        href={`/library/${encodeURIComponent(item.id)}`}
        render={renderLink}
        variant="outline"
        size="sm"
        onClick={onSettled}
      >
        {t("courses.uploads.open")}
      </ButtonLink>
    </output>
  );
}

/** The student's files filed under the course: added here (dropped or chosen), read like the Library's. */
function Materials({
  course,
  teaching,
  refused,
  scroller,
}: {
  course: CourseDetail;
  teaching: boolean;
  /** The free answer is used: a file would be refused, and so would a question about one. */
  refused: boolean;
  scroller: RefObject<HTMLDivElement | null>;
}) {
  const t = useT();
  const intl = useIntl();
  const courseId = course.id;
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
        onAsk={refused ? undefined : actions.askAbout}
        onExport={(item, format) => exportCitations({ kind: "item", id: item.id }, format)}
        filing={(item) => ({ ...actions.filed(item), here: courseId })}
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
            if (registry !== undefined && !refused && files.length > 0) {
              uploads.add(files, registry.accepted, courseId);
            }
          }}
          accept={registry === undefined ? undefined : pickerAccept(registry.accepted)}
          disabled={registry === undefined || refused}
          hint={t(refused ? "courses.materials.refused" : "courses.materials.hint")}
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
            .filter((upload) => upload.stage === "existing")
            .map((upload) => (
              <ExistingUpload
                key={upload.localId}
                upload={upload}
                onSettled={() => uploads.remove(upload.localId)}
              />
            ))}
        </div>
      ) : null}
      {body}
    </Part>
  );
}

/** The course's sets, with what is due across them and a review of only those, then what is new. */
function Flashcards({ courseId }: { courseId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const sets = useSets({ course: courseId });
  const due = useDue(courseId);
  const fresh = useNewCards(courseId);
  const missed = useMissed(courseId).data?.total ?? 0;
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
                  {set.new_count > 0 ? (
                    <span>{t("courses.cards.fresh", { count: set.new_count })}</span>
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
            variant="outline"
            size="sm"
          >
            {t("courses.cards.review")}
          </ButtonLink>
        </div>
      ) : null}
      {fresh === null ? null : (
        <div className="eulen-courses-due">
          <span>{t("courses.cards.fresh", { count: fresh.count })}</span>
          <ButtonLink
            href={`/cards/${fresh.set.id}/study?scope=all`}
            render={renderLink}
            variant="outline"
            size="sm"
          >
            {t("courses.cards.start")}
          </ButtonLink>
        </div>
      )}
      {missed > 0 ? (
        <div className="eulen-courses-due">
          <span>{t("courses.cards.missed", { count: missed })}</span>
          <ButtonLink
            href={`/cards/review?course=${courseId}&missed=true`}
            render={renderLink}
            variant="outline"
            size="sm"
          >
            {t("courses.cards.goOver")}
          </ButtonLink>
        </div>
      ) : null}
      {body}
    </Part>
  );
}

/** What the person writes for this course in the Writer, and a new document filed under it. */
function Documents({ courseId }: { courseId: string }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const documents = useDocuments({ q: "", course: courseId });
  const [busy, setBusy] = useState(false);
  const all = (documents.data?.pages ?? []).flatMap((page) => page.body);

  const start = () => {
    setBusy(true);
    const title = t("courses.documents.untitled");
    createDocument(client, "doc", title, { blocks: [] }, courseId).then(
      (made) => {
        void refreshLists(queryClient);
        void navigate({ to: "/writer/$documentId", params: { documentId: made.id } });
      },
      (error: unknown) => {
        setBusy(false);
        toast(
          failureToast(error, intl, t("courses.documents.newFailed"), start, "course-document-new"),
        );
      },
    );
  };

  let body: ReactNode;
  if (documents.isPending) body = <Placeholder variant="rows" count={2} />;
  else if (documents.isError && documents.data === undefined) {
    body = (
      <PartFailure
        message={t("courses.documents.failed")}
        onRetry={() => void documents.refetch()}
      />
    );
  } else if (all.length === 0) {
    body = <p className="eulen-courses-said">{t("courses.documents.empty")}</p>;
  } else {
    body = (
      <>
        <ul className="eulen-courses-list">
          {all.map((document) => (
            <li key={document.id} className="eulen-courses-row">
              <Link
                to="/writer/$documentId"
                params={{ documentId: document.id }}
                className="eulen-courses-row-link"
              >
                <span className="eulen-courses-row-title" dir="auto">
                  {document.title}
                </span>
                <span className="eulen-courses-row-details">
                  <time dateTime={document.updated_at}>
                    {t("courses.documents.edited", {
                      when: intl.formatDate(document.updated_at, { dateStyle: "medium" }),
                    })}
                  </time>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <More
          hasMore={documents.hasNextPage}
          loading={documents.isFetchingNextPage}
          failed={documents.isFetchNextPageError}
          onMore={() => void documents.fetchNextPage()}
        />
      </>
    );
  }
  return (
    <Part
      id="eulen-course-documents"
      title={t("courses.documents.title")}
      action={
        <Button variant="ghost" size="sm" loading={busy} onClick={start}>
          {t("courses.documents.new")}
        </Button>
      }
    >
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
              href={prepareHref(courseId, next)}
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

/** From one course the person is working in to another, without going back to the list. */
function CourseSwitcher({ courseId }: { courseId: string }) {
  const t = useT();
  const locale = languageOf(useIntl());
  const others = (useActiveCourses().data ?? []).filter(({ course }) => course.id !== courseId);
  if (others.length === 0) return null;
  return (
    <Dropdown>
      <DropdownTrigger variant="ghost" size="sm">
        {t("courses.switch")}
      </DropdownTrigger>
      <DropdownContent align="end">
        {others.map(({ course }) => (
          <DropdownLinkItem
            key={course.id}
            href={`/courses/${course.id}`}
            render={<RouterAnchor />}
          >
            <span dir="auto">{courseLabel(locale, course)}</span>
          </DropdownLinkItem>
        ))}
      </DropdownContent>
    </Dropdown>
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
  const dates = useRef<ExamDatesHandle>(null);
  const freeNote = useId();
  const free = useFreeAnswer();
  // Where the student's own plan places the course, and only what the plan states.
  const planned = useMyCourses(!teaching).data?.find((entry) => entry.course.id === courseId);

  const back = (
    <ButtonLink
      href="/courses"
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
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
      planned?.year == null ? null : t("courses.year", { year: planned.year }),
      planned?.semester == null ? null : t("courses.semester", { semester: planned.semester }),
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
          <div className="eulen-course-actions">
            <Button
              variant="outline"
              leadingIcon={<CalendarPlus strokeWidth={2} />}
              onClick={() => dates.current?.add()}
            >
              {t("courses.dates.add")}
            </Button>
            {free === "used" ? (
              <Button disabled aria-describedby={freeNote}>
                {t("courses.course.ask")}
              </Button>
            ) : (
              <ButtonLink
                href={`/?course=${courseId}`}
                render={renderLink}
                variant="primary"
                leadingIcon={<MessageSquare strokeWidth={2} />}
              >
                {t("courses.course.ask")}
              </ButtonLink>
            )}
          </div>
        </header>
        {free === null ? null : (
          <div id={freeNote}>
            {free === "used" ? (
              <FreeAnswerUsed />
            ) : (
              <p className="eulen-courses-hint">{t("freeAnswer.unused")}</p>
            )}
          </div>
        )}
        {data.withdrawn ? <Banner tone="info">{t("courses.course.withdrawn")}</Banner> : null}
        <NextStep courseId={courseId} teaching={teaching} />
        <About course={data} asking={free === "used" ? null : teaching ? "teach" : "learn"} />
        <ExamDates courseId={courseId} ref={dates} />
        <Materials
          course={data}
          teaching={teaching}
          refused={free === "used"}
          scroller={scroller}
        />
        {teaching ? <Exams courseId={courseId} /> : null}
        <Flashcards courseId={courseId} />
        <Documents courseId={courseId} />
        <Conversations courseId={courseId} />
        {/* Preparing for an exam is for the one who sits it. */}
        {teaching ? null : <ExamPreparation courseId={courseId} />}
      </>
    );
  }

  return (
    <div ref={scroller} className="eulen-settings-page eulen-courses-page">
      <div className="eulen-courses-column">
        <div className="eulen-course-nav">
          {back}
          <CourseSwitcher courseId={courseId} />
        </div>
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
