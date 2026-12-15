import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { RunCard, type RunStatus } from "./RunCard";

export type { RunStatus } from "./RunCard";

/** Council's three steps, in order (eulen-backend `CouncilStage`). */
export type CouncilStage = "take" | "review" | "synthesis";

const STAGES: readonly CouncilStage[] = ["take", "review", "synthesis"];

interface RunStatusCardBase {
  status: RunStatus;
  /** The student's question, as they asked it. */
  question: string;
  /** The student asked to stop it, and it has not stopped yet (`cancel_requested`). */
  cancelling?: boolean | undefined;
  /** Stops it. Offered while it waits or runs. */
  onCancel?: (() => void) | undefined;
  /** Why it failed, in the caller's words. Default "Didn't finish". */
  failureMessage?: string | undefined;
  /** What to do with the outcome, such as reading the result; shown once it has ended. */
  action?: ReactNode;
  /**
   * The student is elsewhere in Eulen when it finishes: its end is `ready`, strong, rather than
   * `success` (15-sound.md §4).
   */
  away?: boolean | undefined;
  /** A quiet line under where it stands, in the caller's words. */
  detail?: ReactNode;
}

export interface ResearchRunProps extends RunStatusCardBase {
  kind: "research";
  /** Rounds finished so far (`batches_completed`). Research has no known total, so none is shown. */
  rounds: number;
}

export interface CouncilRunProps extends RunStatusCardBase {
  kind: "council";
  /**
   * The last step that finished, or `null` before the first; absent where the backend does not say
   * (a member watching another's session in a shared thread): then no step is claimed.
   */
  completedStage?: CouncilStage | null | undefined;
}

export type RunStatusCardProps = ResearchRunProps | CouncilRunProps;

/** The step Council is on, from the last one that finished: 1, 2 or 3. */
function councilStep(completed: CouncilStage | null): number {
  if (completed === null) return 1;
  return Math.min(STAGES.length, STAGES.indexOf(completed) + 2);
}

/**
 * A long job's own surface, for Deep research and Council: the question, where the work stands in
 * the backend's terms (research: rounds done, with no total; Council: its step), the outcome, and a
 * way to cancel. While it runs, its edge holds the working color, and the working light makes one lap
 * when it starts and each time real progress arrives, never more often than every 15 s (D8).
 */
export function RunStatusCard(props: RunStatusCardProps) {
  const { kind, status, failureMessage } = props;
  const intl = useIntl();

  let words: string;
  let step: string | null = null;
  if (status === "queued") {
    words = intl.formatMessage({ id: "run.queued" });
  } else if (status === "failed") {
    words =
      failureMessage !== undefined && failureMessage !== ""
        ? failureMessage
        : intl.formatMessage({ id: "run.failed" });
  } else if (props.kind === "research") {
    const id =
      status === "running"
        ? "run.research.running"
        : status === "completed"
          ? "run.research.done"
          : "run.research.stopped";
    words = intl.formatMessage({ id }, { rounds: props.rounds });
  } else if (status === "running" && props.completedStage === undefined) {
    words = intl.formatMessage({ id: "run.council.running" });
  } else if (status === "running") {
    const current = councilStep(props.completedStage ?? null);
    const stage = STAGES[current - 1] ?? "synthesis";
    words = intl.formatMessage({ id: `run.council.${stage}` });
    step = intl.formatMessage({ id: "run.council.step" }, { step: current, total: STAGES.length });
  } else {
    words = intl.formatMessage({
      id: status === "completed" ? "run.council.done" : "run.council.stopped",
    });
  }

  return (
    <RunCard
      kind={kind}
      status={status}
      question={props.question}
      words={words}
      step={step}
      detail={props.detail}
      progress={props.kind === "research" ? props.rounds : (props.completedStage ?? "none")}
      cancelling={props.cancelling}
      onCancel={props.onCancel}
      action={props.action}
      away={props.away}
    />
  );
}
