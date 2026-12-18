import { useNavigate } from "@tanstack/react-router";
import { BookOpenCheck, Globe, Plus, Telescope } from "lucide-react";
import { type ReactNode, type RefObject, useRef } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import { PagedList } from "../../components/paged-list";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { isPlainClick } from "../../lib/layout/click";
import { neighbourLink } from "../../lib/layout/neighbour";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { type Task, TASK_KINDS, type TaskKind, isTaskKind } from "./api";
import type { MessageId } from "./messages";
import { flattenPages, useFinishedTasks, useStandingTasks, useTaskCapabilities } from "./queries";
import { instantWords, scheduleWords } from "./schedule";
import { TaskMenu } from "./TaskMenu";
import { TasksI18n } from "./TasksI18n";
import { taskStatusOf } from "./words";
import "./tasks.css";

/** A row's height before it is measured: two lines of instruction and a line of details. */
const ROW_ESTIMATE = 96;

/** Each kind's icon: a globe for a page, a book for study, a telescope for research. */
export function KindIcon({ kind }: { kind: string }) {
  if (kind === "recurring_monitoring") return <Globe strokeWidth={2} />;
  if (kind === "deadline_prep") return <BookOpenCheck strokeWidth={2} />;
  return <Telescope strokeWidth={2} />;
}

/** The student's tasks (30-council-and-tasks.md §6.2). */
export function TasksScreen() {
  return (
    <TasksI18n>
      <TasksPage />
    </TasksI18n>
  );
}

function TasksPage() {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const renderLink = useRouterAnchor();
  const scroller = useRef<HTMLDivElement>(null);
  const capabilities = useCapabilities();
  const access = surfaceAccess(capabilities.data, "agent_tasks");
  const known = access !== undefined;
  const standing = useStandingTasks(known);
  const finished = useFinishedTasks(known);
  const limits = useTaskCapabilities(access === "entitled");
  const standingRows = flattenPages(standing.data);
  const finishedRows = flattenPages(finished.data);
  // The Finished part, read again after it failed, has no data and so is pending again: it holds its own
  // place meanwhile, and the page keeps what it has drawn.
  const finishedRetry = isRetrying(finished);

  // The plan could not be read: say so, never guess that tasks are not the student's.
  if (capabilities.isError && access === undefined) {
    return (
      <Page scroller={scroller}>
        <PlanFailed retry={() => void capabilities.refetch()} error={capabilities.error} />
      </Page>
    );
  }

  if (capabilities.isPending || standing.isPending || (finished.isPending && !finishedRetry)) {
    return (
      <Page scroller={scroller}>
        <Placeholder variant="lines" count={2} />
        <Placeholder variant="rows" count={4} />
      </Page>
    );
  }

  if (standing.isError && standingRows.length === 0) {
    return (
      <Page scroller={scroller}>
        <StateMessage
          tone="failure"
          title={t("tasks.failed")}
          reference={standing.error instanceof ApiError ? standing.error.correlationId : null}
          headingLevel={2}
          action={
            <Button variant="outline" onClick={() => void standing.refetch()}>
              {t("tasks.tryAgain")}
            </Button>
          }
        />
      </Page>
    );
  }

  // A Finished part that could not be read, or is being read again, may be holding tasks: nothing is said
  // to be missing, by the empty view or by the plan.
  const nothing =
    standingRows.length === 0 && finishedRows.length === 0 && !finished.isError && !finishedRetry;

  // Another plan, and nothing of the student's here: say so, rather than an empty page (C9).
  if (access === "none" && nothing) {
    return (
      <Page scroller={scroller}>
        <StateMessage
          tone="unavailable"
          title={t("tasks.notInPlan.title")}
          description={t("tasks.notInPlan.body")}
          headingLevel={2}
          action={
            <ButtonLink href="/plans" render={renderLink} variant="outline">
              {t("composerControls.seePlans")}
            </ButtonLink>
          }
        />
      </Page>
    );
  }

  const atLimit = limits.data !== undefined && limits.data.standing >= limits.data.max_standing;

  return (
    <Page scroller={scroller}>
      {access === "entitled" ? (
        <div className="eulen-tasks-toolbar">
          {limits.data === undefined ? null : (
            <p className="eulen-tasks-muted">
              {t("tasks.count", {
                standing: limits.data.standing,
                max: limits.data.max_standing,
              })}
            </p>
          )}
          {atLimit ? (
            <Button
              variant="primary"
              leadingIcon={<Plus strokeWidth={2} />}
              className="eulen-tasks-new"
              disabled
              aria-describedby="eulen-tasks-limit"
            >
              {t("tasks.new")}
            </Button>
          ) : (
            <ButtonLink
              href="/tasks/new"
              render={renderLink}
              variant="primary"
              leadingIcon={<Plus strokeWidth={2} />}
              className="eulen-tasks-new"
            >
              {t("tasks.new")}
            </ButtonLink>
          )}
          {atLimit ? (
            <p className="eulen-tasks-muted" id="eulen-tasks-limit">
              {t("tasks.atLimit")}
            </p>
          ) : null}
        </div>
      ) : (
        <Banner
          tone="info"
          action={
            <ButtonLink href="/plans" render={renderLink} variant="outline" size="sm">
              {t("composerControls.seePlans")}
            </ButtonLink>
          }
        >
          {t("tasks.dormant")}
        </Banner>
      )}
      {nothing ? <Empty entitled={access === "entitled"} /> : null}
      {standingRows.length > 0 ? (
        <TaskSection
          id="eulen-tasks-standing"
          heading={t("tasks.standing")}
          label={t("tasks.standing.label")}
          rows={standingRows}
          query={standing}
          scroller={scroller}
        />
      ) : null}
      {finishedRows.length > 0 || finished.isError || finishedRetry ? (
        <TaskSection
          id="eulen-tasks-finished"
          heading={t("tasks.finished")}
          label={t("tasks.finished.label")}
          rows={finishedRows}
          query={finished}
          scroller={scroller}
        />
      ) : null}
    </Page>
  );
}

/** The plan could not be read (a connection, the server): in place, with Try again and the reference. */
export function PlanFailed({ retry, error }: { retry: () => void; error: unknown }) {
  const intl = useIntl();
  return (
    <StateMessage
      tone="failure"
      title={intl.formatMessage({ id: "tasks.planFailed" })}
      reference={error instanceof ApiError ? error.correlationId : null}
      headingLevel={2}
      action={
        <Button variant="outline" onClick={retry}>
          {intl.formatMessage({ id: "tasks.tryAgain" })}
        </Button>
      }
    />
  );
}

function Page({
  scroller,
  children,
}: {
  scroller: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  return (
    <div ref={scroller} className="eulen-settings-page eulen-tasks-page">
      <div className="eulen-tasks-column">{children}</div>
    </div>
  );
}

/**
 * No task yet (§6.2): the page's own empty view, drawn as every other's is (Eulen, ready, a line and a
 * sentence; 17-character.md §9), then, where the plan can start one, the three kinds, each with its own
 * way in. A paused plan has the same view with Eulen asleep, as a paused account's Dashboard does, and
 * none of the ways in: what it cannot start is said once, above, by the plan's own notice.
 */
function Empty({ entitled }: { entitled: boolean }) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const renderLink = useRouterAnchor();
  return (
    <div className="eulen-tasks-empty">
      <StateMessage
        tone="empty"
        character={entitled ? "idle" : "sleeping"}
        title={t("tasks.empty.title")}
        description={t("tasks.empty.body")}
        headingLevel={2}
      />
      {entitled ? (
        <ul className="eulen-tasks-kinds">
          {TASK_KINDS.map((kind) => (
            <li key={kind} className="eulen-tasks-kind">
              <span className="eulen-tasks-kind-icon" aria-hidden="true">
                <KindIcon kind={kind} />
              </span>
              <span className="eulen-tasks-kind-text">
                <span className="eulen-tasks-kind-name">{t(`tasks.kind.${kind}`)}</span>
                <span className="eulen-tasks-muted">{t(`tasks.kind.${kind}.description`)}</span>
              </span>
              <ButtonLink
                href={`/tasks/new?type=${kind}`}
                render={renderLink}
                variant="outline"
                size="sm"
                aria-label={t("tasks.setUp.kind", { kind: t(`tasks.kind.${kind}`) })}
              >
                {t("tasks.setUp")}
              </ButtonLink>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type TaskRead = ReturnType<typeof useStandingTasks>;

/** A part read again after it failed has no data, so it is pending again: it is not a first load. */
function isRetrying(query: TaskRead): boolean {
  return query.isPending && query.errorUpdateCount > 0;
}

function TaskSection({
  id,
  heading,
  label,
  rows,
  query,
  scroller,
}: {
  id: string;
  heading: string;
  label: string;
  rows: readonly Task[];
  query: TaskRead;
  scroller: RefObject<HTMLDivElement | null>;
}) {
  const intl = useIntl();
  const t = (key: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id: key }, values);
  return (
    <section className="eulen-tasks-section" aria-labelledby={id}>
      <h2 className="eulen-tasks-heading" id={id}>
        {heading}
      </h2>
      {isRetrying(query) ? (
        <Placeholder variant="rows" count={2} />
      ) : query.isError && rows.length === 0 ? (
        <StateMessage
          tone="failure"
          title={t("tasks.failed")}
          reference={query.error instanceof ApiError ? query.error.correlationId : null}
          headingLevel={3}
          action={
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("tasks.tryAgain")}
            </Button>
          }
        />
      ) : (
        <PagedList
          items={rows}
          getKey={(task) => task.id}
          label={label}
          scroller={scroller}
          estimate={ROW_ESTIMATE}
          hasMore={query.hasNextPage}
          loadingMore={query.isFetchingNextPage}
          moreFailed={query.isFetchNextPageError}
          onLoadMore={() => void query.fetchNextPage()}
          words={{
            loadingMore: t("tasks.loadingMore"),
            moreFailed: t("tasks.moreFailed"),
            tryAgain: t("tasks.tryAgain"),
          }}
          renderRow={(task) => <TaskRow task={task} />}
        />
      )}
    </section>
  );
}

/**
 * One task: its instruction is the row's link, with its kind, schedule, state and next run under it, and
 * its menu beside the link.
 */
function TaskRow({ task }: { task: Task }) {
  const intl = useIntl();
  const t = (key: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id: key }, values);
  const navigate = useNavigate();
  const link = useRef<HTMLAnchorElement>(null);
  const status = taskStatusOf(task.status);
  const kind: TaskKind | null = isTaskKind(task.kind) ? task.kind : null;
  return (
    <>
      <span className="eulen-tasks-row-icon" aria-hidden="true">
        <KindIcon kind={task.kind} />
      </span>
      <a
        ref={link}
        href={`/tasks/${encodeURIComponent(task.id)}`}
        className="eulen-tasks-row"
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          void navigate({ to: "/tasks/$taskId", params: { taskId: task.id } });
        }}
      >
        <span className="eulen-tasks-row-title" dir="auto">
          {task.instruction}
        </span>
        <span className="eulen-tasks-row-details">
          <Badge variant={status.badge} size="sm">
            {t(status.words)}
          </Badge>
          {kind === null ? null : <span>{t(`tasks.kind.${kind}`)}</span>}
          <span>{scheduleWords(intl, t, task)}</span>
          {task.status === "active" ? (
            <span>
              {t("tasks.next", { when: instantWords(intl, task.next_run_at, task.timezone) })}
            </span>
          ) : null}
          {task.consecutive_failures > 0 ? (
            <span className="eulen-tasks-row-warning">{t("tasks.struggling")}</span>
          ) : null}
        </span>
      </a>
      <TaskMenu
        task={task}
        // The task after it, else the one before, else (no standing task left) the way to a new one.
        focusAfterEnd={() =>
          neighbourLink(link.current?.closest("li")) ??
          link.current
            ?.closest(".eulen-tasks-column")
            ?.querySelector<HTMLElement>(".eulen-tasks-new") ??
          null
        }
      />
    </>
  );
}
