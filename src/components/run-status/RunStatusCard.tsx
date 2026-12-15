import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { RunCard, type RunStatus } from "./RunCard";

export type { RunStatus } from "./RunCard";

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

/**
 * Council as a member watching another's session sees it: that it works and how it ended (the backend
 * tells members no more; its student sees the Council trail, CouncilTrail.md).
 */
export interface CouncilRunProps extends RunStatusCardBase {
  kind: "council";
}

export type RunStatusCardProps = ResearchRunProps | CouncilRunProps;

/**
 * A long job's own surface, for Deep research and Council: the question, where the work stands in
 * the backend's terms (research: rounds done, with no total; Council: that it works), the outcome, and a
 * way to cancel. While it runs, its edge holds the working color, and the working light makes one lap
 * when it starts and each time real progress arrives, never more often than every 15 s (D8).
 */
export function RunStatusCard(props: RunStatusCardProps) {
  const { kind, status, failureMessage } = props;
  const intl = useIntl();

  let words: string;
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
  } else if (status === "running") {
    words = intl.formatMessage({ id: "run.council.running" });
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
      detail={props.detail}
      progress={props.kind === "research" ? props.rounds : "none"}
      cancelling={props.cancelling}
      onCancel={props.onCancel}
      action={props.action}
      away={props.away}
    />
  );
}
