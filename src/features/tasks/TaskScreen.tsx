import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MessageSquareText, Pause, PencilLine, Play } from "lucide-react";
import { type RefObject, useRef } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, ButtonLink, LinkButton } from "../../components/button";
import { EulenCharacter } from "../../components/eulen-character";
import { Facts } from "../../components/facts";
import { ConfirmModal } from "../../components/modal";
import { PagedList } from "../../components/paged-list";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError, readFailure } from "../../lib/api";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { skillNames, useSkillLibrary } from "../skills";
import { isChangeable, isSelfPaused, useTaskActions } from "./actions";
import { taskCharacter } from "./character";
import { isEnded, isStanding, isTaskKind, type Task, type TaskRun } from "./api";
import type { MessageId } from "./messages";
import { flattenPages, useRuns, useTask } from "./queries";
import { instantWords, scheduleWords } from "./schedule";
import { KindIcon } from "./TasksScreen";
import { TasksI18n } from "./TasksI18n";
import { costOf, outcomeOf, taskStatusOf } from "./words";
import "./tasks.css";

/** A run row's height before it is measured. */
const RUN_ESTIMATE = 72;

/** One task (30-council-and-tasks.md §6.4). */
export function TaskScreen({ taskId }: { taskId: string }) {
  return (
    <TasksI18n>
      <TaskPage taskId={taskId} />
    </TasksI18n>
  );
}

function TaskPage({ taskId }: { taskId: string }) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const renderLink = useRouterAnchor();
  const scroller = useRef<HTMLDivElement>(null);
  const query = useTask(taskId);

  const back = (
    <ButtonLink
      href="/tasks"
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
      className="eulen-tasks-back"
    >
      {t("tasks.page.back")}
    </ButtonLink>
  );

  const notHere = (why: MessageId) => (
    <StateMessage
      tone="unavailable"
      character="failed"
      title={t("tasks.page.notFound.title")}
      description={t(why)}
      headingLevel={2}
      action={
        <ButtonLink href="/tasks" render={renderLink} variant="outline">
          {t("tasks.page.notFound.back")}
        </ButtonLink>
      }
    />
  );

  const failure = readFailure(query);
  let body;
  if (failure !== null) {
    const missing = failure instanceof ApiError && failure.code === "not_found";
    body = missing ? (
      notHere("tasks.page.notFound.body")
    ) : (
      <StateMessage
        tone="failure"
        character="failed"
        title={t("tasks.page.failed")}
        reference={failure instanceof ApiError ? failure.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("tasks.tryAgain")}
          </Button>
        }
      />
    );
  } else if (query.data === undefined) {
    body = (
      <>
        <Placeholder variant="lines" count={2} />
        <Placeholder variant="rows" count={3} />
      </>
    );
  } else if (isEnded(query.data.status)) {
    // The student ended it, so it is gone from their tasks: its address says so, as a missing one does.
    body = notHere("tasks.page.ended.body");
  } else {
    body = <TaskBody task={query.data} scroller={scroller} />;
  }

  return (
    <div ref={scroller} className="eulen-settings-page eulen-tasks-page">
      <div className="eulen-tasks-column">
        {back}
        {body}
      </div>
    </div>
  );
}

function TaskBody({ task, scroller }: { task: Task; scroller: RefObject<HTMLDivElement | null> }) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const renderLink = useRouterAnchor();
  const navigate = useNavigate();
  const access = surfaceAccess(useCapabilities().data, "agent_tasks");
  const library = useSkillLibrary().data;
  // Ending a task takes the student back to the list, which no longer has it (§6.4).
  const { act, acting } = useTaskActions(task, () => navigate({ to: "/tasks" }));
  const status = taskStatusOf(task.status);
  const standing = isStanding(task.status);
  const names = skillNames(library);
  const styles = task.skills.flatMap((id) => {
    const name = names.get(id);
    return name === undefined ? [] : [name];
  });

  const selfPaused = isSelfPaused(task);
  const changeable = isChangeable(task);
  // The newest run, from the history's own read (one request): whether one is under way.
  const latest = flattenPages(useRuns(task.id).data)[0];
  const character = taskCharacter(task, latest, access === "dormant" && standing);

  return (
    <article className="eulen-tasks-task" aria-labelledby="eulen-task-title">
      <header className="eulen-tasks-task-header">
        {/*
          Eulen in the task's state (17-character.md §9). A task's page is read, not watched: it holds
          still on arrival and moves only when the task's state changes while it is open.
        */}
        <EulenCharacter
          className="eulen-tasks-character"
          state={character}
          size="small"
          beat={null}
        />
        <h2 className="eulen-tasks-title" id="eulen-task-title" dir="auto">
          {task.instruction}
        </h2>
        <div className="eulen-tasks-row-details">
          <Badge variant={status.badge} size="sm">
            {t(status.words)}
          </Badge>
          {isTaskKind(task.kind) ? (
            <span className="eulen-tasks-kind-line">
              <span className="eulen-tasks-row-icon" aria-hidden="true">
                <KindIcon kind={task.kind} />
              </span>
              {t(`tasks.kind.${task.kind}`)}
            </span>
          ) : null}
        </div>
      </header>

      {access === "dormant" && standing ? (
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
      ) : selfPaused ? (
        <Banner
          tone="warning"
          action={
            <Button
              variant="outline"
              size="sm"
              loading={acting === "resume"}
              onClick={() => void act("resume").catch(() => undefined)}
            >
              {t("tasks.page.resume")}
            </Button>
          }
        >
          {t("tasks.page.selfPaused", { count: task.consecutive_failures })}
        </Banner>
      ) : null}

      <div className="eulen-tasks-actions">
        {task.status === "active" ? (
          <Button
            variant="outline"
            leadingIcon={<Pause strokeWidth={2} />}
            loading={acting === "pause"}
            onClick={() => void act("pause").catch(() => undefined)}
          >
            {t("tasks.page.pause")}
          </Button>
        ) : null}
        {task.status === "paused" && !selfPaused ? (
          <Button
            variant="outline"
            leadingIcon={<Play strokeWidth={2} />}
            loading={acting === "resume"}
            onClick={() => void act("resume").catch(() => undefined)}
          >
            {t("tasks.page.resume")}
          </Button>
        ) : null}
        {changeable ? (
          <ButtonLink
            href={`/tasks/${encodeURIComponent(task.id)}/edit`}
            render={renderLink}
            variant="outline"
            leadingIcon={<PencilLine strokeWidth={2} />}
          >
            {t("tasks.page.change")}
          </ButtonLink>
        ) : null}
        {task.thread_id === null ? null : (
          <ButtonLink
            href={`/chat/${encodeURIComponent(task.thread_id)}`}
            render={renderLink}
            variant="outline"
            leadingIcon={<MessageSquareText strokeWidth={2} />}
          >
            {t("tasks.page.open")}
          </ButtonLink>
        )}
        {standing ? (
          <ConfirmModal
            trigger={
              <Button variant="ghost" className="eulen-tasks-end">
                {t("tasks.page.end")}
              </Button>
            }
            title={t("tasks.page.end.title")}
            description={t("tasks.page.end.body")}
            confirmLabel={t("tasks.page.end.confirm")}
            pendingLabel={t("tasks.page.end.pending")}
            cancelLabel={t("tasks.page.end.keep")}
            onConfirm={() => act("cancel")}
          />
        ) : null}
      </div>

      <Facts
        facts={[
          { id: "schedule", label: t("tasks.fact.schedule"), value: scheduleWords(intl, t, task) },
          task.status === "active" &&
            (task.upcoming_runs.length > 1
              ? {
                  id: "runs",
                  label: t("tasks.fact.runs"),
                  value: intl.formatList(
                    task.upcoming_runs.map((run) => instantWords(intl, run, task.timezone)),
                    { type: "conjunction" },
                  ),
                }
              : {
                  id: "next",
                  label: t("tasks.fact.next"),
                  value: instantWords(intl, task.next_run_at, task.timezone),
                }),
          task.monitoring_target_url !== null && {
            id: "page",
            label: t("tasks.fact.page"),
            dir: "ltr",
            value: (
              <a
                href={task.monitoring_target_url}
                target="_blank"
                rel="noopener noreferrer"
                className="eulen-tasks-url"
              >
                {task.monitoring_target_url}
              </a>
            ),
          },
          styles.length > 0 && {
            id: "style",
            label: t("tasks.fact.style"),
            value: intl.formatList(styles, { type: "conjunction" }),
          },
          { id: "zone", label: t("tasks.fact.zone"), dir: "ltr", value: task.timezone },
          task.created_at !== null && {
            id: "created",
            label: t("tasks.fact.created"),
            value: instantWords(intl, task.created_at, task.timezone),
          },
        ]}
      />

      <History task={task} scroller={scroller} />
    </article>
  );
}

/** Every run, newest first, with what it did and what it cost (§6.4). */
function History({ task, scroller }: { task: Task; scroller: RefObject<HTMLDivElement | null> }) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const runs = useRuns(task.id);
  const rows = flattenPages(runs.data);

  let body;
  if (runs.isPending) body = <Placeholder variant="rows" count={3} />;
  else if (runs.isError && rows.length === 0) {
    body = (
      <StateMessage
        tone="failure"
        title={t("tasks.history.failed")}
        reference={runs.error instanceof ApiError ? runs.error.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void runs.refetch()}>
            {t("tasks.tryAgain")}
          </Button>
        }
      />
    );
  } else if (rows.length === 0) {
    body = (
      <p className="eulen-tasks-muted">
        {task.status === "active"
          ? t("tasks.history.empty", {
              when: instantWords(intl, task.next_run_at, task.timezone),
            })
          : t("tasks.history.emptyEnded")}
      </p>
    );
  } else {
    body = (
      <PagedList
        items={rows}
        getKey={(run) => run.id}
        label={t("tasks.history.label")}
        scroller={scroller}
        estimate={RUN_ESTIMATE}
        hasMore={runs.hasNextPage}
        loadingMore={runs.isFetchingNextPage}
        moreFailed={runs.isFetchNextPageError}
        onLoadMore={() => void runs.fetchNextPage()}
        words={{
          loadingMore: t("tasks.loadingMore"),
          moreFailed: t("tasks.history.moreFailed"),
          tryAgain: t("tasks.tryAgain"),
        }}
        renderRow={(run) => <RunRow task={task} run={run} />}
      />
    );
  }

  return (
    <section className="eulen-tasks-section" aria-labelledby="eulen-task-history">
      <h3 className="eulen-tasks-heading" id="eulen-task-history">
        {t("tasks.history")}
      </h3>
      {body}
    </section>
  );
}

function RunRow({ task, run }: { task: Task; run: TaskRun }) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const renderLink = useRouterAnchor();
  const outcome = outcomeOf(t, task.kind, run);
  const cost = costOf(t, run);
  const thread = task.thread_id;
  return (
    <div className="eulen-tasks-run" data-tone={outcome.tone}>
      <span className="eulen-tasks-run-outcome">{outcome.words}</span>
      <span className="eulen-tasks-row-details">
        <span>
          {t("tasks.run.due", {
            when: instantWords(intl, run.scheduled_instant, task.timezone),
          })}
        </span>
        {cost === null ? null : <span>{cost}</span>}
      </span>
      {outcome.excerpt === null ? null : (
        <p className="eulen-tasks-excerpt" dir="auto">
          {outcome.excerpt}
        </p>
      )}
      {thread !== null && outcome.messageId !== null ? (
        <LinkButton
          href={`/chat/${encodeURIComponent(thread)}?at=${encodeURIComponent(outcome.messageId)}`}
          render={renderLink}
          className="eulen-tasks-run-link"
        >
          {t("tasks.run.read")}
        </LinkButton>
      ) : null}
      {thread !== null && outcome.researching ? (
        <LinkButton
          href={`/chat/${encodeURIComponent(thread)}`}
          render={renderLink}
          className="eulen-tasks-run-link"
        >
          {t("tasks.run.follow")}
        </LinkButton>
      ) : null}
    </div>
  );
}
