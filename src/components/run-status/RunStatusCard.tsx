import { Check, CircleAlert, Square, Telescope, Users } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { Button } from "../button";
import { MorphText } from "../morph-text";
import { Spinner } from "../spinner/Spinner";
import { useWorkingLight } from "./working-light";
import "./run-status.css";

/** A Deep research run's or a Council session's lifecycle (eulen-backend `DeepResearchStatus`, `CouncilStatus`). */
export type RunStatus = "queued" | "running" | "completed" | "cancelled" | "failed";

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
}

export interface ResearchRunProps extends RunStatusCardBase {
  kind: "research";
  /** Rounds finished so far (`batches_completed`). Research has no known total, so none is shown. */
  rounds: number;
}

export interface CouncilRunProps extends RunStatusCardBase {
  kind: "council";
  /** The last step that finished (`council_stage` event), or `null` before the first. */
  completedStage: CouncilStage | null;
}

export type RunStatusCardProps = ResearchRunProps | CouncilRunProps;

/** The design system's state for each status (12-design-system.md §2). */
const DESIGN_STATUS = {
  queued: "pending",
  running: "working",
  completed: "success",
  cancelled: "idle",
  failed: "failure",
} as const satisfies Record<RunStatus, string>;

/** The step Council is on, from the last one that finished: 1, 2 or 3. */
function councilStep(completed: CouncilStage | null): number {
  if (completed === null) return 1;
  return Math.min(STAGES.length, STAGES.indexOf(completed) + 2);
}

/** The sounds of a run's life (12-design-system.md §8): only for a change seen here, never on arrival. */
function useRunSounds(status: RunStatus, away: boolean) {
  const previous = useRef(status);
  useEffect(() => {
    const before = previous.current;
    previous.current = status;
    if (before === status) return;
    if (status === "running" && before === "queued") cue("loading", { emphasis: "subtle" });
    else if (status === "completed") {
      if (away) cue("ready", { emphasis: "strong" });
      else cue("success");
    } else if (status === "failed") cue("error");
    // A cancel has already sounded: the Cancel button plays `close`.
  }, [status, away]);
}

/**
 * A long job's own surface, for Deep research and Council: the question, where the work stands in
 * the backend's terms (research: rounds done, with no total; Council: its step), the outcome, and a
 * way to cancel. While it runs, its edge holds the working color, and the working light makes one lap
 * when it starts and each time real progress arrives, never more often than every 15 s (D8).
 */
export function RunStatusCard(props: RunStatusCardProps) {
  const {
    kind,
    status,
    question,
    cancelling = false,
    onCancel,
    failureMessage,
    action,
    away = false,
  } = props;
  const intl = useIntl();
  const reduced = useReducedMotion();
  const surface = useRef<HTMLElement>(null);
  const titleId = useId();
  const working = status === "running";
  const progress = props.kind === "research" ? props.rounds : (props.completedStage ?? "none");
  const lap = useWorkingLight(surface, working, progress, reduced);
  useRunSounds(status, away);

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
  } else if (status === "running") {
    const current = councilStep(props.completedStage);
    const stage = STAGES[current - 1] ?? "synthesis";
    words = intl.formatMessage({ id: `run.council.${stage}` });
    step = intl.formatMessage({ id: "run.council.step" }, { step: current, total: STAGES.length });
  } else {
    words = intl.formatMessage({
      id: status === "completed" ? "run.council.done" : "run.council.stopped",
    });
  }

  let badge;
  if (status === "queued") badge = <Spinner />;
  else if (status === "completed") badge = <Check strokeWidth={2.25} />;
  else if (status === "failed") badge = <CircleAlert strokeWidth={2} />;
  else if (status === "cancelled") badge = <Square strokeWidth={2.5} fill="currentColor" />;
  else if (kind === "research") badge = <Telescope strokeWidth={2} />;
  else badge = <Users strokeWidth={2} />;

  const ongoing = status === "queued" || status === "running";

  return (
    <section
      ref={surface}
      className="eulen-run"
      data-kind={kind}
      data-status={DESIGN_STATUS[status]}
      data-reduced-motion={reduced ? "" : undefined}
      aria-labelledby={titleId}
    >
      {lap === null ? null : <span key={lap} className="eulen-run-light" aria-hidden="true" />}
      <div className="eulen-run-header">
        <span className="eulen-run-badge" aria-hidden="true">
          <span className="eulen-run-glyph" key={status}>
            {badge}
          </span>
        </span>
        <div className="eulen-run-heading">
          <p className="eulen-run-kind">
            {intl.formatMessage({ id: kind === "research" ? "run.research" : "run.council" })}
          </p>
          <p id={titleId} className="eulen-run-question" dir="auto">
            {question}
          </p>
        </div>
      </div>
      <div className="eulen-run-progress">
        {/* Read politely as it changes: at the start, on each step and at the end (12 §2). */}
        <output className="eulen-run-status" dir="auto">
          <MorphText text={words} />
          {step === null ? null : <span className="eulen-visually-hidden">{step}</span>}
        </output>
        {step === null ? null : (
          <p className="eulen-run-step" aria-hidden="true">
            {step}
          </p>
        )}
      </div>
      {ongoing && onCancel ? (
        <div className="eulen-run-actions">
          <Button
            variant="outline"
            size="sm"
            loading={cancelling}
            loadingLabel={intl.formatMessage({ id: "run.cancelling" })}
            onClick={(event) => {
              // Cancelling is `close` (15-sound.md §4).
              event.preventDefault();
              cue("close");
              onCancel();
            }}
          >
            {intl.formatMessage({ id: "run.cancel" })}
          </Button>
        </div>
      ) : null}
      {!ongoing && action ? <div className="eulen-run-actions">{action}</div> : null}
    </section>
  );
}
