import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessageSquareText, Pause, PencilLine, Play } from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, ButtonLink, LinkButton } from "../../components/button";
import { ConfirmModal } from "../../components/modal";
import { PagedList } from "../../components/paged-list";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { skillNames, useSkillLibrary } from "../skills";
import { actOnTask, isStanding, isTaskKind, type Task, type TaskAction, type TaskRun } from "./api";
import type { MessageId } from "./messages";
import { flattenPages, refreshTask, useRuns, useTask } from "./queries";
import { instantWords, scheduleWords, whenOf } from "./schedule";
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

  let body;
  if (query.isPending) {
    body = (
      <>
        <Placeholder variant="lines" count={2} />
        <Placeholder variant="rows" count={3} />
      </>
    );
  } else if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.code === "not_found";
    body = missing ? (
      <StateMessage
        tone="unavailable"
        title={t("tasks.page.notFound.title")}
        description={t("tasks.page.notFound.body")}
        headingLevel={2}
        action={
          <ButtonLink href="/tasks" render={renderLink} variant="outline">
            {t("tasks.page.notFound.back")}
          </ButtonLink>
        }
      />
    ) : (
      <StateMessage
        tone="failure"
        title={t("tasks.page.failed")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("tasks.tryAgain")}
          </Button>
        }
      />
    );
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
  const client = useApiClient();
  const queryClient = useQueryClient();
  const renderLink = useRouterAnchor();
  const access = surfaceAccess(useCapabilities().data, "agent_tasks");
  const library = useSkillLibrary().data;
  const [acting, setActing] = useState<TaskAction | null>(null);
  const status = taskStatusOf(task.status);
  const standing = isStanding(task.status);
  const names = skillNames(library);
  const styles = task.skills.flatMap((id) => {
    const name = names.get(id);
    return name === undefined ? [] : [name];
  });

  const act = (action: TaskAction): Promise<void> => {
    setActing(action);
    return actOnTask(client, task.id, action).then(
      (updated) => {
        setActing(null);
        void refreshTask(queryClient, updated);
        toast({
          status: "success",
          title: t(
            action === "pause"
              ? "tasks.page.paused"
              : action === "resume"
                ? "tasks.page.resumed"
                : "tasks.page.ended",
          ),
        });
      },
      (error: unknown) => {
        setActing(null);
        toast(
          failureToast(
            error,
            intl,
            t("tasks.page.actionFailed"),
            action === "cancel" ? null : () => void act(action),
            `task-${action}`,
          ),
        );
        throw error;
      },
    );
  };

  const selfPaused = task.status === "paused" && task.consecutive_failures > 0;
  // A task handed off to run now has nothing to change: its one run is its whole schedule (K10).
  const changeable = standing && whenOf(task)?.mode !== "now";

  return (
    <article className="eulen-tasks-task" aria-labelledby="eulen-task-title">
      <header className="eulen-tasks-task-header">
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
            leadingIcon={<Play strokeWidth={2} className="eulen-icon-directional" />}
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

      <dl className="eulen-tasks-facts">
        <div>
          <dt>{t("tasks.fact.schedule")}</dt>
          <dd>{scheduleWords(intl, t, task)}</dd>
        </div>
        {task.status === "active" ? (
          <div>
            <dt>{t("tasks.fact.next")}</dt>
            <dd>{instantWords(intl, task.next_run_at, task.timezone)}</dd>
          </div>
        ) : null}
        {task.monitoring_target_url === null ? null : (
          <div>
            <dt>{t("tasks.fact.page")}</dt>
            <dd>
              <a
                href={task.monitoring_target_url}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="eulen-tasks-url"
              >
                {task.monitoring_target_url}
              </a>
            </dd>
          </div>
        )}
        {styles.length === 0 ? null : (
          <div>
            <dt>{t("tasks.fact.style")}</dt>
            <dd>{intl.formatList(styles, { type: "conjunction" })}</dd>
          </div>
        )}
        <div>
          <dt>{t("tasks.fact.zone")}</dt>
          <dd dir="ltr">{task.timezone}</dd>
        </div>
        {task.created_at === null ? null : (
          <div>
            <dt>{t("tasks.fact.created")}</dt>
            <dd>{instantWords(intl, task.created_at, task.timezone)}</dd>
          </div>
        )}
      </dl>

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
