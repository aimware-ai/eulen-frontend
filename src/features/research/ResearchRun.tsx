import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { AssistantMessage } from "../../components/message";
import {
  ResearchTrailPlaceholder,
  RunStatusCard,
  type RunStatus,
} from "../../components/run-status";
import { ResearchTrail, TrailI18n } from "../../components/run-status/ResearchTrail";
import { useApiClient } from "../../lib/api";
import { Answer } from "../answer";
import type { ResearchRun } from "./api";
import { runStatus } from "../run-trail/status";
import { settledTrail } from "../run-trail/follow-store";
import { useRevealed } from "../run-trail/useRevealed";
import { useFollowRuns } from "./follow";
import {
  type FollowedRun,
  focusAtHandOver,
  followed as followedStore,
  useFollowedRun,
  useFollowedRuns,
} from "./follow-store";
import {
  fetchResearchRun,
  fetchTrail,
  runKey,
  type TrailSnapshot,
  trailKey,
  trailView,
} from "./trail";

/**
 * A Deep research run in its thread (20-chat.md §20), loaded with the conversation only when a thread
 * has one: its student sees the run's work as it happens and its report revealed in place; anyone else
 * in a shared thread sees where it stands, as the backend shows them (`research_progress`).
 */

export { runStatus } from "../run-trail/status";

/**
 * Follows the student's own runs of the thread shown, and once one is done, keeps its trail and its
 * question in the cache, where its stored report reads them: the hand-over never fetches or moves.
 */
export function ResearchFollower({ runs }: { runs: readonly ResearchRun[] }) {
  useFollowRuns(runs.map((run) => run.id));
  const followed = useFollowedRuns();
  const queryClient = useQueryClient();
  useEffect(() => {
    for (const run of runs) {
      const state = followed[run.id];
      const settled = settledTrail(state);
      if (settled === null || state?.outcome?.kind !== "done") continue;
      const messageId = state.outcome.messageId ?? run.message_id;
      // The run's last read, after its end, is the stored trail.
      queryClient.setQueryData<TrailSnapshot>(trailKey(run.id), {
        runId: run.id,
        status: "completed",
        ...settled,
      });
      if (queryClient.getQueryData(runKey(run.id)) === undefined) {
        queryClient.setQueryData<ResearchRun>(runKey(run.id), {
          ...run,
          status: "completed",
          message_id: messageId,
        });
      }
    }
  }, [followed, runs, queryClient]);
  return null;
}

export interface ResearchRunItemProps {
  run: ResearchRun;
  /** The reader started it: only they may follow its trail and cancel it. */
  own: boolean;
  cancelling: boolean;
  onCancel?: (() => void) | undefined;
  /** The student is elsewhere when it finishes (15-sound.md §4). */
  away: boolean;
  /** Whether its steps are shown, kept by the conversation while the row is scrolled away. */
  expanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

export function ResearchRunItem(props: ResearchRunItemProps) {
  return (
    <TrailI18n>
      <RunItem {...props} />
    </TrailI18n>
  );
}

function RunItem({
  run,
  own,
  cancelling,
  onCancel,
  away,
  expanded,
  onExpandedChange,
}: ResearchRunItemProps) {
  const intl = useIntl();
  const followed = useFollowedRun(run.id);
  const status = runStatus(
    run.status,
    followed?.outcome ?? null,
    (followed?.trail?.steps.length ?? 0) > 0,
  );

  if (!own || followed === undefined || followed.unavailable) {
    // Where it stands, as the backend shows every member of the thread: no trail is theirs to see
    // (eulen-backend #195), and an empty one would promise what never comes.
    return (
      <RunStatusCard
        kind="research"
        status={status}
        question={run.query}
        rounds={run.batches_completed}
        cancelling={cancelling}
        onCancel={onCancel}
        away={away}
        detail={
          !own && (status === "queued" || status === "running")
            ? intl.formatMessage({ id: "trail.watching" })
            : undefined
        }
      />
    );
  }
  return (
    <FollowedRunItem
      run={run}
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

function FollowedRunItem({
  run,
  followed,
  status,
  cancelling,
  onCancel,
  away,
  expanded,
  onExpandedChange,
}: Omit<ResearchRunItemProps, "own"> & { followed: FollowedRun; status: RunStatus }) {
  const view = trailView(followed.trail?.steps ?? []);
  const revealed = useRevealed(followed);
  // The row leaves at the hand-over: focus held in its card goes on, in the stored report's trail.
  // Only a run that ended with its report hands over; a row leaving otherwise (the conversation
  // left, the run stopped) passes nothing on, and a row drawn again takes back what it passed.
  const surface = useRef<HTMLDivElement>(null);
  const runId = run.id;
  useLayoutEffect(() => {
    const element = surface.current;
    focusAtHandOver.delete(runId);
    return () => {
      const done = followedStore.getState().runs[runId]?.outcome?.kind === "done";
      if (done && element !== null && element.contains(document.activeElement)) {
        focusAtHandOver.add(runId);
      }
    };
  }, [runId]);
  return (
    <div ref={surface}>
      <AssistantMessage
        lead={
          <ResearchTrail
            status={status}
            question={run.query}
            questions={view.questions}
            planned={view.planned}
            // The report arriving is the writing's end: the steps stay folded.
            writing={view.writing || followed.report !== ""}
            sources={view.sources}
            milestones={view.milestones}
            reading={followed.trail === null}
            reconnecting={followed.connection === "reconnecting"}
            cancelling={cancelling || run.cancel_requested}
            onCancel={onCancel}
            away={away}
            expanded={expanded}
            onExpandedChange={onExpandedChange}
          />
        }
      >
        {followed.report === "" ? null : (
          // Revealed until the thread's stored report takes its place: never shown as final from here.
          <Answer content={revealed} streaming />
        )}
      </AssistantMessage>
    </div>
  );
}

/**
 * A stored report's run, above its words: its question and its steps, folded, as they were when the
 * report arrived. Read for the run's own student only (`MessageResponse.research_run_id`). Until both
 * reads have answered, and if either cannot be read, its place is kept by the placeholder of the same
 * geometry, so the report never moves.
 */
export function ReportTrail({
  runId,
  question = null,
  expanded,
  onExpandedChange,
}: {
  runId: string;
  /** The run's question as the report names it, drawn while the run is read. */
  question?: string | null | undefined;
  expanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}) {
  const client = useApiClient();
  const run = useQuery({
    queryKey: runKey(runId),
    queryFn: ({ signal }) => fetchResearchRun(client, runId, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const trail = useQuery({
    queryKey: trailKey(runId),
    queryFn: ({ signal }) => fetchTrail(client, runId, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const ready = run.data !== undefined && trail.data !== undefined;
  const surface = useRef<HTMLDivElement>(null);
  // Focus that was in the run's card when it handed over comes to the same control here: taken from
  // the hand-over on this trail's first draw, so it never jumps here on a later one.
  const handedFocus = useRef(false);
  useLayoutEffect(() => {
    if (focusAtHandOver.delete(runId)) handedFocus.current = true;
  }, [runId]);
  useLayoutEffect(() => {
    if (!ready || !handedFocus.current) return;
    handedFocus.current = false;
    surface.current?.querySelector<HTMLElement>(".eulen-disclosure-trigger")?.focus();
  }, [ready]);
  if (run.data === undefined || trail.data === undefined) {
    // Its place is kept from the first frame, so the report never moves when the run arrives.
    return <ResearchTrailPlaceholder question={question} failed={run.isError || trail.isError} />;
  }
  const view = trailView(trail.data.steps);
  return (
    <div ref={surface}>
      <ResearchTrail
        status={runStatus(run.data.status, null)}
        question={run.data.query}
        questions={view.questions}
        planned={view.planned}
        writing={view.writing}
        sources={view.sources}
        milestones={view.milestones}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        stored
      />
    </div>
  );
}
