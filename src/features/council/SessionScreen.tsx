import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { AssistantMessage } from "../../components/message";
import { Placeholder } from "../../components/placeholder";
import { RunStatusCard, type RunStatus } from "../../components/run-status";
import { StateMessage } from "../../components/state-message";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../components/tabs";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { onAccountEvent } from "../../lib/api/account-events";
import { logger } from "../../lib/log/log";
import { Answer } from "../answer";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { subjectKey, useExportsInWorkspace } from "../exports";
import { skillNames, useSkillLibrary } from "../skills";
import {
  cancelSession,
  type CouncilSession,
  type CouncilStage,
  type CouncilTake,
  completedStage,
  isActive,
  sessionStreamPath,
  stageEventSchema,
  stageOf,
} from "./api";
import { CouncilI18n } from "./CouncilI18n";
import { seedDraft } from "./draft";
import type { MessageId } from "./messages";
import { refreshSession, useSession } from "./queries";
import { perspectiveName, takeName } from "./words";
import "./council.css";

const log = logger("council", "session");

const RUN_STATUSES: readonly RunStatus[] = [
  "queued",
  "running",
  "completed",
  "cancelled",
  "failed",
];

function isRunStatus(status: string): status is RunStatus {
  return (RUN_STATUSES as readonly string[]).includes(status);
}

/** The run status card's status for the backend's; one the app does not know reads as waiting. */
function runStatusOf(status: string): RunStatus {
  return isRunStatus(status) ? status : "queued";
}

/** One deliberation (28-council-and-tasks.md §5.2). */
export function SessionScreen({ sessionId }: { sessionId: string }) {
  return (
    <CouncilI18n>
      <SessionPage sessionId={sessionId} />
    </CouncilI18n>
  );
}

/**
 * Keeps a running session current (K9): the account's `council_stage` event for this session and the
 * session's own stream's ending each read it once; nothing polls. Returns the latest stage announced, so
 * the card can say a stage is over before its rows are read.
 */
function useFollowSession(session: CouncilSession | undefined): CouncilStage | null {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [announced, setAnnounced] = useState<CouncilStage | null>(null);
  const sessionId = session?.id ?? null;
  const active = session !== undefined && isActive(session.status);

  useEffect(() => {
    if (sessionId === null || !active) return undefined;
    const stopListening = onAccountEvent(({ event, data }) => {
      if (event !== "council_stage") return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        log.warn("A Council stage event was not JSON");
        return;
      }
      const checked = stageEventSchema.safeParse(parsed);
      if (!checked.success || checked.data.session_id !== sessionId) return;
      const stage = stageOf(checked.data.stage);
      if (stage !== null) setAnnounced(stage);
      void refreshSession(queryClient, sessionId);
    });
    const stream = client.stream({
      path: sessionStreamPath(sessionId),
      onEvent: ({ event }) => {
        if (event !== "done" && event !== "stopped" && event !== "error") return;
        // The ending is told once; the stream is closed here, before it could reconnect and hear it again.
        stream.close();
        void refreshSession(queryClient, sessionId);
      },
    });
    return () => {
      stopListening();
      stream.close();
    };
  }, [client, queryClient, sessionId, active]);

  return announced;
}

function SessionPage({ sessionId }: { sessionId: string }) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const query = useSession(sessionId);
  const session = query.data;
  const announced = useFollowSession(session);
  const [cancelling, setCancelling] = useState(false);
  // The run status card shows while the session runs, and stays once it ends in front of the student
  // so its end is said; a session opened after it ended needs no card: the page says how it ended.
  const [followed, setFollowed] = useState(false);
  if (!followed && session !== undefined && isActive(session.status)) setFollowed(true);

  const back = (
    <ButtonLink
      href="/council"
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
      className="eulen-council-back"
    >
      {t("council.back")}
    </ButtonLink>
  );

  let body;
  if (query.isPending) {
    body = (
      <>
        <Placeholder variant="lines" count={2} />
        <Placeholder variant="block" />
      </>
    );
  } else if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.code === "not_found";
    body = missing ? (
      <StateMessage
        tone="unavailable"
        title={t("council.notFound.title")}
        description={t("council.notFound.body")}
        headingLevel={2}
        action={
          <ButtonLink href="/council" render={renderLink} variant="outline">
            {t("council.notFound.back")}
          </ButtonLink>
        }
      />
    ) : (
      <StateMessage
        tone="failure"
        title={t("council.failed")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("council.tryAgain")}
          </Button>
        }
      />
    );
  } else if (session !== undefined) {
    const current = session;
    const status = runStatusOf(current.status);
    const active = isActive(current.status);
    const askAgain = () => {
      seedDraft(current.question);
      void navigate({ to: "/council" });
    };
    body = (
      <article className="eulen-council-session" aria-labelledby="eulen-council-question">
        <header className="eulen-council-session-header">
          <h2 className="eulen-council-question" id="eulen-council-question" dir="auto">
            {current.question}
          </h2>
          {current.created_at === null ? null : (
            <p className="eulen-council-muted">
              {t("council.asked", {
                date: intl.formatDate(current.created_at, {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })}
            </p>
          )}
        </header>
        {followed ? (
          <RunStatusCard
            kind="council"
            status={status}
            question={current.question}
            completedStage={completedStage(current, announced)}
            cancelling={current.cancel_requested || cancelling}
            away={typeof document !== "undefined" && document.visibilityState === "hidden"}
            onCancel={
              active
                ? () => {
                    setCancelling(true);
                    cancelSession(client, current.id).then(
                      (updated) => {
                        queryClient.setQueryData(["council", "session", current.id], updated);
                      },
                      (error: unknown) => {
                        setCancelling(false);
                        toast(
                          failureToast(
                            error,
                            intl,
                            t("council.cancel.failed"),
                            null,
                            "council-cancel",
                          ),
                        );
                      },
                    );
                  }
                : undefined
            }
          />
        ) : null}
        <AnswerSection session={current} />
        <StageSection
          session={current}
          stage="take"
          heading="council.session.takes"
          listLabel="council.session.takesLabel"
          pending="council.session.takesPending"
        />
        <StageSection
          session={current}
          stage="review"
          heading="council.session.reviews"
          listLabel="council.session.reviewsLabel"
          pending="council.session.reviewsPending"
        />
        {active ? null : (
          <div className="eulen-council-actions">
            <Button
              variant="outline"
              leadingIcon={<RotateCcw strokeWidth={2} />}
              onClick={askAgain}
            >
              {t("council.askAgain")}
            </Button>
            <ButtonLink href="/council" render={renderLink} variant="ghost">
              {t("council.askAnother")}
            </ButtonLink>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="eulen-settings-page eulen-council-page">
      <div className="eulen-council-column">
        {back}
        {body}
      </div>
    </div>
  );
}

/** Eulen's answer: the synthesis, with Copy and Export; or where things stand without it (§5.2). */
function AnswerSection({ session }: { session: CouncilSession }) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const exports = useExportsInWorkspace();
  const library = useSkillLibrary().data;
  const synthesis = session.takes.find((take) => take.stage === "synthesis");
  const subject = { kind: "council_session", id: session.id } as const;
  const names = skillNames(library);
  const skills = session.skills.flatMap((id) => {
    const name = names.get(id);
    return name === undefined ? [] : [name];
  });

  let content;
  if (synthesis !== undefined) {
    content = (
      <AssistantMessage
        copyText={synthesis.content}
        skills={skills}
        onExport={(format) => exports.start(subject, format)}
        exporting={exports.pending.has(subjectKey(subject))}
      >
        <Answer content={synthesis.content} diagrams={synthesis.diagrams} />
      </AssistantMessage>
    );
  } else {
    const words: MessageId =
      session.status === "failed"
        ? "council.session.answerFailed"
        : session.status === "cancelled"
          ? "council.session.answerStopped"
          : "council.session.answerPending";
    content = <p className="eulen-council-muted">{t(words)}</p>;
  }

  return (
    <section className="eulen-council-section" aria-labelledby="eulen-council-answer">
      <h3 className="eulen-council-heading" id="eulen-council-answer">
        {t("council.session.answer")}
      </h3>
      {content}
    </section>
  );
}

/**
 * The takes, or the reviews: one tab per perspective, in the backend's order, each appearing as its row
 * is stored (K6). A review's "Take 2" is the second take, so every name carries its number.
 */
function StageSection({
  session,
  stage,
  heading,
  listLabel,
  pending,
}: {
  session: CouncilSession;
  stage: "take" | "review";
  heading: MessageId;
  listLabel: MessageId;
  pending: MessageId;
}) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const rows: CouncilTake[] = session.takes.filter((take) => take.stage === stage);
  const headingId = `eulen-council-${stage}`;
  const [chosen, setChosen] = useState<string | null>(null);
  const first = rows[0];
  const value =
    chosen !== null && rows.some((take) => String(take.position) === chosen)
      ? chosen
      : first === undefined
        ? null
        : String(first.position);

  return (
    <section className="eulen-council-section" aria-labelledby={headingId}>
      <h3 className="eulen-council-heading" id={headingId}>
        {t(heading)}
      </h3>
      {rows.length === 0 || value === null ? (
        <p className="eulen-council-muted">{t(pending)}</p>
      ) : (
        <Tabs value={value} onValueChange={(next) => setChosen(next)} variant="line">
          <TabsList aria-label={t(listLabel)}>
            {rows.map((take) => (
              <TabsTab key={take.position} value={String(take.position)}>
                {perspectiveName(intl, take)}
              </TabsTab>
            ))}
          </TabsList>
          {rows.map((take) => (
            <TabsPanel key={take.position} value={String(take.position)}>
              <h4 className="eulen-council-take-name">{takeName(intl, take)}</h4>
              <div className="eulen-council-take">
                <Answer content={take.content} diagrams={take.diagrams} />
              </div>
            </TabsPanel>
          ))}
        </Tabs>
      )}
    </section>
  );
}
