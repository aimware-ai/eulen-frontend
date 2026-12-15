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

/** The design system's state for each status (12-design-system.md §2). */
const DESIGN_STATUS = {
  queued: "pending",
  running: "working",
  completed: "success",
  cancelled: "idle",
  failed: "failure",
} as const satisfies Record<RunStatus, string>;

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

export interface RunCardProps {
  kind: "research" | "council";
  status: RunStatus;
  /** The student's question, as they asked it. */
  question: string;
  /** Where it stands, in words: read politely as they change. */
  words: string;
  /** Council's "Step 2 of 3", at the inline end; null otherwise. */
  step?: string | null | undefined;
  /** A quiet line under the words. */
  detail?: ReactNode;
  /** Changes each time real progress arrives: the working light laps on it (D8). */
  progress: string | number;
  cancelling?: boolean | undefined;
  onCancel?: (() => void) | undefined;
  action?: ReactNode;
  away?: boolean | undefined;
  /** What the surface holds under where it stands: a research run's trail. */
  children?: ReactNode;
  className?: string | undefined;
}

/**
 * The surface every long job is drawn on (RunStatus.md, ResearchTrail.md): a card with the kind and
 * the question, where it stands, the still working edge and the working light, its sounds, Cancel,
 * and the outcome's action. The Run status card and the Research trail are both this card.
 */
export function RunCard({
  kind,
  status,
  question,
  words,
  step = null,
  detail,
  progress,
  cancelling = false,
  onCancel,
  action,
  away = false,
  children,
  className,
}: RunCardProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const surface = useRef<HTMLElement>(null);
  const titleId = useId();
  const lap = useWorkingLight(surface, status === "running", progress, reduced);
  useRunSounds(status, away);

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
      className={className === undefined ? "eulen-run" : `eulen-run ${className}`}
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
          <p
            id={titleId}
            // A question still being read keeps its line (the placeholder's bar), so nothing moves.
            className={
              question === ""
                ? "eulen-run-question eulen-run-placeholder-line"
                : "eulen-run-question"
            }
            dir="auto"
          >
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
      {detail === undefined || detail === null ? null : (
        <p className="eulen-run-detail" dir="auto">
          {detail}
        </p>
      )}
      {children}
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
