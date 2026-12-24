import { CircleCheck, CircleDashed, CircleSlash, Lightbulb, MessagesSquare } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useIntl } from "react-intl";
import { isolate } from "../../lib/i18n/isolate";
import { Disclosure } from "../disclosure";

/** Where one view of the question stands (`features/council/trail.ts`, `TrailPerspective`). */
export type PerspectiveState =
  /** Still forming its view. */
  | "forming"
  /** Its view is formed; the others are not all formed yet, or review has not begun. */
  | "formed"
  /** Reviewing the other views. */
  | "reviewing"
  /** Its review is written. */
  | "reviewed"
  /** The deliberation ended before its view formed. */
  | "unformed";

export interface PerspectiveRowProps {
  /** The view's name, in the interface's words ("The skeptical view"). */
  name: string;
  state: PerspectiveState;
  /** Its view in one sentence, as the backend gives it; null while forming or where withheld. */
  conclusion: string | null;
  /** Its review in one sentence, once reviewed; null where withheld. */
  note: string | null;
  /** It came in while the student watched. */
  entering?: boolean | undefined;
  /**
   * The full view, drawn behind "Read the full view" once the deliberation has ended: mounted only
   * while open. Absent, no disclosure is offered.
   */
  renderFullView?: (() => ReactNode) | undefined;
}

const ICONS = {
  forming: CircleDashed,
  formed: Lightbulb,
  reviewing: MessagesSquare,
  reviewed: CircleCheck,
  unformed: CircleSlash,
} as const satisfies Record<PerspectiveState, unknown>;

/**
 * One of Council's views in its trail (components/PerspectiveRow.md): its name, its conclusion in one
 * sentence as it lands, its review's sentence attached once written, and, once the deliberation has
 * ended, its full view one disclosure away. A sentence the backend withholds is said neutrally ("Formed
 * its view."), never invented. Drawn inside the Council trail, whose words it reads.
 */
export function PerspectiveRow({
  name,
  state,
  conclusion,
  note,
  entering = false,
  renderFullView,
}: PerspectiveRowProps) {
  const intl = useIntl();
  const Icon = ICONS[state];
  // The first line as it was drawn: a view landing later comes in quietly.
  const [firstState] = useState(state === "forming" ? "forming" : "formed");
  const formedNow = state !== "forming" && state !== "unformed";
  const lineChanged = formedNow && firstState === "forming";

  let line: ReactNode;
  if (state === "forming") line = intl.formatMessage({ id: "council.view.forming" });
  else if (state === "unformed") line = intl.formatMessage({ id: "council.view.unformed" });
  else line = conclusion ?? intl.formatMessage({ id: "council.view.formed" });

  let review: ReactNode = null;
  if (state === "reviewing") {
    review = (
      <p className="eulen-trail-line eulen-perspective-review" dir="auto">
        {intl.formatMessage({ id: "council.view.reviewing" })}
      </p>
    );
  } else if (state === "reviewed") {
    review = (
      <p
        // Its review attaches as it lands: it comes in quietly.
        className="eulen-trail-line eulen-perspective-review"
        data-entering={firstState === "reviewed" ? undefined : ""}
        dir="auto"
      >
        {note === null ? (
          intl.formatMessage({ id: "council.view.reviewed" })
        ) : (
          <>
            <span className="eulen-perspective-review-label">
              {intl.formatMessage({ id: "council.view.reviewLabel" })}
            </span>{" "}
            {/* The view's own words, in their own direction (CLAUDE.md §5). */}
            <bdi dir="auto">{note}</bdi>
          </>
        )}
      </p>
    );
  }

  return (
    <li
      className="eulen-trail-row eulen-perspective"
      data-state={state}
      data-entering={entering ? "" : undefined}
    >
      <span className="eulen-trail-icon" aria-hidden="true">
        <Icon strokeWidth={2} />
      </span>
      <div className="eulen-trail-text">
        <p className="eulen-trail-question" dir="auto">
          {name}
        </p>
        <p
          key={formedNow ? "formed" : state}
          className="eulen-trail-line"
          data-entering={lineChanged ? "" : undefined}
          dir="auto"
        >
          {formedNow && conclusion !== null ? <bdi dir="auto">{conclusion}</bdi> : line}
        </p>
        {review}
        {renderFullView === undefined ? null : (
          <Disclosure
            className="eulen-perspective-full"
            // Named with its view, so a list of rows' "Read the full view" can be told apart by ear.
            label={intl.formatMessage(
              { id: "council.view.read" },
              { view: isolate(name), hidden: visuallyHidden },
            )}
          >
            <div className="eulen-perspective-full-body">{renderFullView()}</div>
          </Disclosure>
        )}
      </div>
    </li>
  );
}

/** A message's part that is read aloud but not drawn. */
function visuallyHidden(chunks: ReactNode[]) {
  return <span className="eulen-visually-hidden">{chunks}</span>;
}
