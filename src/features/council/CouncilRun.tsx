import { type Query, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { AssistantMessage } from "../../components/message";
import {
  ResearchTrailPlaceholder,
  RunStatusCard,
  type RunStatus,
} from "../../components/run-status";
import {
  CouncilTrail,
  CouncilTrailI18n,
  type CouncilTrailPerspective,
} from "../../components/run-status/CouncilTrail";
import { Spinner } from "../../components/spinner/Spinner";
import { useApiClient } from "../../lib/api";
import { Answer } from "../answer";
import { runStatus } from "../run-trail/status";
import { endedSessionsKey, threadKey } from "../conversation";
import { settledTrail } from "../run-trail/follow-store";
import { useRevealed } from "../run-trail/useRevealed";
import { type CouncilSession, isActive } from "./api";
import { useFollowSessions } from "./follow";
import {
  type FollowedSession,
  followedSessions,
  sessionFocusAtHandOver,
  useFollowedSession,
  useFollowedSessions,
} from "./follow-store";
import {
  type CouncilDetail,
  detailKey,
  fetchCouncil,
  fetchTrail,
  type TrailSnapshot,
  trailKey,
  trailView,
} from "./trail";

/**
 * A Council session in its thread (20-chat.md §21, D40), loaded with the conversation only when a thread
 * has one: its student sees the deliberation as it happens and its answer revealed in place; anyone else
 * in a shared thread sees where it stands, as the backend shows them.
 */

/**
 * How long a session's read stays fresh: for good once the session has ended, never while it worked,
 * since its takes were still being written (a read seeded at the start, or taken on a reload for the
 * question). A view is never said to be missing from a read that could not yet hold it.
 */
function untilEnded(query: Query<CouncilDetail>): number {
  const read = query.state.data;
  return read !== undefined && isActive(read.status) ? 0 : Number.POSITIVE_INFINITY;
}

/**
 * Follows the student's own sessions of the thread shown, and once one is done, keeps its trail in the
 * cache, where its stored answer reads it: the hand-over never fetches or moves.
 */
export function CouncilFollower({ sessions }: { sessions: readonly CouncilSession[] }) {
  useFollowSessions(sessions.map((session) => session.id));
  const followed = useFollowedSessions();
  const queryClient = useQueryClient();
  /** The sessions whose read was refreshed at their end: once each. */
  const refreshed = useRef(new Set<string>());
  /** The sessions finished with their answer still to be delivered, whose thread was read again. */
  const undelivered = useRef(new Set<string>());
  useEffect(() => {
    for (const session of sessions) {
      const state = followed[session.id];
      if (state?.outcome?.kind !== "done") continue;
      // Finished with its answer still to be delivered: the thread is read again, and its answer
      // arrives with it, or with the thread's news of the delivery (`council_progress`).
      if (state.outcome.messageId === null && !undelivered.current.has(session.id)) {
        undelivered.current.add(session.id);
        if (session.thread_id !== null) {
          // The thread no longer lists it, and no news of its end comes until the answer is
          // delivered: it is kept with the sessions that ended here, finished, so its card stays
          // until the answer takes its place (`handOver`).
          queryClient.setQueryData<CouncilSession[]>(
            endedSessionsKey(session.thread_id),
            (ended = []) => [
              ...ended.filter((each) => each.id !== session.id),
              { ...session, status: "completed", message_id: null },
            ],
          );
          void queryClient.invalidateQueries({ queryKey: threadKey(session.thread_id) });
        }
      }
      // The session's read was taken while it worked (for its question): its takes are only now
      // all stored, so "Read the full view" reads it again.
      if (!refreshed.current.has(session.id)) {
        refreshed.current.add(session.id);
        void queryClient.invalidateQueries({ queryKey: detailKey(session.id) });
      }
      const settled = settledTrail(state);
      if (settled === null) continue;
      queryClient.setQueryData<TrailSnapshot>(trailKey(session.id), {
        sessionId: session.id,
        status: "completed",
        ...settled,
      });
    }
  }, [followed, sessions, queryClient]);
  return null;
}

export interface CouncilRunItemProps {
  session: CouncilSession;
  /** The reader started it: only they may follow its trail and cancel it. */
  own: boolean;
  /**
   * Who asked, for a member watching: the question is its student's alone, so the card is titled
   * by whose it is. Unnamed, "A member's question".
   */
  askedBy?: string | undefined;
  cancelling: boolean;
  onCancel?: (() => void) | undefined;
  /** The student is elsewhere when it finishes (15-sound.md §4). */
  away: boolean;
  /** Whether its views are shown, kept by the conversation while the row is scrolled away. */
  expanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

export function CouncilRunItem(props: CouncilRunItemProps) {
  return (
    <CouncilTrailI18n>
      <RunItem {...props} />
    </CouncilTrailI18n>
  );
}

/**
 * The session's question, for its own student: from the session as started here, or read with the
 * session (`GET /v1/council/sessions/{id}`) where the thread's list, which never carries it, is all
 * this page has (a reload). Null until read.
 */
function useOwnQuestion(session: CouncilSession, own: boolean): string | null {
  const client = useApiClient();
  const detail = useQuery({
    queryKey: detailKey(session.id),
    queryFn: ({ signal }) => fetchCouncil(client, session.id, signal),
    // Read for the question, which never changes; the follower refreshes it at the end for the takes.
    staleTime: Number.POSITIVE_INFINITY,
    enabled: own && session.question === null,
  });
  return session.question ?? detail.data?.question ?? null;
}

function RunItem({
  session,
  own,
  askedBy,
  cancelling,
  onCancel,
  away,
  expanded,
  onExpandedChange,
}: CouncilRunItemProps) {
  const intl = useIntl();
  const followed = useFollowedSession(session.id);
  const question = useOwnQuestion(session, own);
  const status = runStatus(
    session.status,
    followed?.outcome ?? null,
    (followed?.trail?.steps.length ?? 0) > 0,
  );

  if (!own || followed === undefined || followed.unavailable) {
    // Where it stands, as the backend shows every member of the thread: the trail is its student's
    // alone, and an empty one would promise what never comes (T10).
    return (
      <RunStatusCard
        kind="council"
        status={status}
        question={
          own
            ? (question ?? "")
            : intl.formatMessage(
                { id: "run.council.asked" },
                { name: askedBy ?? intl.formatMessage({ id: "person.unnamed" }) },
              )
        }
        cancelling={cancelling}
        onCancel={onCancel}
        away={away}
        detail={
          !own && (status === "queued" || status === "running")
            ? intl.formatMessage({ id: "council.trail.watching" })
            : undefined
        }
      />
    );
  }
  return (
    <FollowedItem
      session={session}
      question={question ?? ""}
      followed={followed}
      status={status}
      cancelling={cancelling}
      onCancel={onCancel}
      away={away}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
    />
  );
}

function FollowedItem({
  session,
  question,
  followed,
  status,
  cancelling,
  onCancel,
  away,
  expanded,
  onExpandedChange,
}: Omit<CouncilRunItemProps, "own" | "askedBy"> & {
  question: string;
  followed: FollowedSession;
  status: RunStatus;
}) {
  const view = trailView(followed.trail?.steps ?? []);
  const revealed = useRevealed(followed);
  // The row leaves at the hand-over: focus held in its card goes on, in the stored answer's trail.
  const surface = useRef<HTMLDivElement>(null);
  const sessionId = session.id;
  useLayoutEffect(() => {
    const element = surface.current;
    sessionFocusAtHandOver.delete(sessionId);
    return () => {
      const done = followedSessions.getState().runs[sessionId]?.outcome?.kind === "done";
      if (done && element !== null && element.contains(document.activeElement)) {
        sessionFocusAtHandOver.add(sessionId);
      }
    };
  }, [sessionId]);
  return (
    <div ref={surface}>
      <AssistantMessage
        lead={
          <CouncilTrail
            status={status}
            question={question}
            // The answer arriving is the writing's end: the views stay folded.
            phase={followed.report === "" ? view.phase : "writing"}
            perspectives={view.perspectives}
            milestones={view.milestones}
            reading={followed.trail === null}
            reconnecting={followed.connection === "reconnecting"}
            cancelling={cancelling || session.cancel_requested}
            onCancel={onCancel}
            away={away}
            expanded={expanded}
            onExpandedChange={onExpandedChange}
          />
        }
      >
        {followed.report === "" ? null : (
          // Revealed until the thread's stored answer takes its place: never shown as final from here.
          <Answer content={revealed} streaming />
        )}
      </AssistantMessage>
    </div>
  );
}

/**
 * A stored answer's session, above its words: its question and its views, folded, as they were when
 * the answer arrived, each full view a disclosure away. Read for the session's own student only
 * (`MessageResponse.council_session_id`). Until the trail is read, and if it cannot be, its place is
 * kept by the placeholder of the same geometry, so the answer never moves.
 */
export function CouncilAnswerTrail({
  sessionId,
  question,
  expanded,
  onExpandedChange,
}: {
  sessionId: string;
  /** The session's question as the answer names it (`council_question`). */
  question: string | null;
  expanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}) {
  const client = useApiClient();
  const trail = useQuery({
    queryKey: trailKey(sessionId),
    queryFn: ({ signal }) => fetchTrail(client, sessionId, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
  // The question is on the answer for its student; read from the session only where it is not.
  const detail = useQuery({
    queryKey: detailKey(sessionId),
    queryFn: ({ signal }) => fetchCouncil(client, sessionId, signal),
    staleTime: untilEnded,
    enabled: question === null,
  });
  const asked = question ?? (detail.data === undefined ? undefined : (detail.data.question ?? ""));
  const ready = trail.data !== undefined && asked !== undefined;
  const surface = useRef<HTMLDivElement>(null);
  const handedFocus = useRef(false);
  useLayoutEffect(() => {
    if (sessionFocusAtHandOver.delete(sessionId)) handedFocus.current = true;
  }, [sessionId]);
  useLayoutEffect(() => {
    if (!ready || !handedFocus.current) return;
    handedFocus.current = false;
    surface.current?.querySelector<HTMLElement>(".eulen-disclosure-trigger")?.focus();
  }, [ready]);
  if (trail.data === undefined || asked === undefined) {
    return (
      <ResearchTrailPlaceholder
        kind="council"
        question={question}
        failed={trail.isError || detail.isError}
      />
    );
  }
  const view = trailView(trail.data.steps);
  return (
    <div ref={surface}>
      <CouncilTrail
        status="completed"
        question={asked}
        phase={view.phase}
        perspectives={view.perspectives}
        milestones={view.milestones}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        stored
        renderFullView={(perspective) => (
          <FullView sessionId={sessionId} perspective={perspective} />
        )}
      />
    </div>
  );
}

/** The take a view wrote: a view's id is its take's `position` in the session's read. */
function takeOf(detail: CouncilDetail, perspective: CouncilTrailPerspective) {
  return detail.takes.find(
    (take) => take.stage === "take" && String(take.position) === perspective.id,
  );
}

/** One view's full take, read with the session when first opened (`GET /v1/council/sessions/{id}`). */
function FullView({
  sessionId,
  perspective,
}: {
  sessionId: string;
  perspective: CouncilTrailPerspective;
}) {
  const intl = useIntl();
  const client = useApiClient();
  const detail = useQuery({
    queryKey: detailKey(sessionId),
    queryFn: ({ signal }) => fetchCouncil(client, sessionId, signal),
    staleTime: untilEnded,
  });
  if (detail.data === undefined && detail.isError) {
    return (
      <>
        <output className="eulen-perspective-full-status" dir="auto">
          {intl.formatMessage({ id: "council.view.failed" })}
        </output>
        <div>
          <Button variant="outline" size="sm" onClick={() => void detail.refetch()}>
            {intl.formatMessage({ id: "council.view.retry" })}
          </Button>
        </div>
      </>
    );
  }
  if (detail.data === undefined) {
    return (
      <output className="eulen-perspective-full-status" dir="auto">
        <Spinner />
        {intl.formatMessage({ id: "council.view.loading" })}
      </output>
    );
  }
  const take = takeOf(detail.data, perspective);
  // A read taken while the session worked is being refreshed: no take is called missing meanwhile.
  if (take === undefined && detail.isFetching) {
    return (
      <output className="eulen-perspective-full-status" dir="auto">
        <Spinner />
        {intl.formatMessage({ id: "council.view.loading" })}
      </output>
    );
  }
  if (take === undefined) {
    return (
      <p className="eulen-perspective-full-status" dir="auto">
        {intl.formatMessage({ id: "council.view.missing" })}
      </p>
    );
  }
  return <Answer content={take.content} diagrams={take.diagrams} />;
}
