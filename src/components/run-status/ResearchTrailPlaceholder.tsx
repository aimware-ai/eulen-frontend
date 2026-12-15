import { Check } from "lucide-react";
import { useIntl } from "react-intl";
import "./run-status.css";

export interface ResearchTrailPlaceholderProps {
  /**
   * The run's question, where the report names it (`MessageResponse.research_query`): drawn as the
   * folded card draws it, so the place kept is the card's however the question wraps.
   */
  question?: string | null | undefined;
  /** The run's steps could not be read: said in place of where it stands, nothing else drawn. */
  failed?: boolean | undefined;
}

/**
 * Where a stored report's folded run will be (components/ResearchTrail.md, "Loading"): the same
 * geometry as the folded Research trail, drawn at once with the report, so nothing moves when the
 * run's steps arrive. It states only what the report proves (a Deep research run, finished, and its
 * question where the report names it) and leaves the rest empty; it is busy while the reads are under
 * way. Loaded with the conversation, unlike the trail itself, so it can stand in for it before the
 * trail's code arrives.
 */
export function ResearchTrailPlaceholder({
  question = null,
  failed = false,
}: ResearchTrailPlaceholderProps) {
  const intl = useIntl();
  return (
    <section
      className="eulen-run eulen-run-placeholder"
      data-kind="research"
      data-status="success"
      aria-busy={failed ? undefined : true}
      aria-label={intl.formatMessage({ id: failed ? "run.research" : "run.research.loading" })}
    >
      <div className="eulen-run-header">
        <span className="eulen-run-badge" aria-hidden="true">
          <span className="eulen-run-glyph">
            <Check strokeWidth={2.25} />
          </span>
        </span>
        <div className="eulen-run-heading">
          <p className="eulen-run-kind">{intl.formatMessage({ id: "run.research" })}</p>
          {question === null ? (
            // The question's line, kept until the run is read.
            <p className="eulen-run-question eulen-run-placeholder-line" aria-hidden="true" />
          ) : (
            <p className="eulen-run-question" dir="auto">
              {question}
            </p>
          )}
        </div>
      </div>
      <div className="eulen-run-progress">
        <p className="eulen-run-status">{intl.formatMessage({ id: "run.research.finished" })}</p>
      </div>
      <div className="eulen-run-placeholder-body">
        <p className="eulen-run-placeholder-summary eulen-run-placeholder-line" dir="auto">
          {failed ? intl.formatMessage({ id: "run.research.unreadable" }) : null}
        </p>
        <span className="eulen-run-placeholder-trigger" aria-hidden="true" />
      </div>
    </section>
  );
}
