import { type ReactNode, useEffect, useRef, useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { isolate } from "../../lib/i18n/isolate";
import { Disclosure } from "../disclosure";
import type { CharacterState } from "../eulen-character";
import { COUNCIL_TRAIL_MESSAGES } from "./council-trail-messages";
import { MergedMessages } from "./MergedMessages";
import { PerspectiveRow, type PerspectiveState } from "./PerspectiveRow";
import { RunCard, type RunStatus } from "./RunCard";
import "./research-trail.css";
import "./council-trail.css";

/** Where the deliberation is (`features/council/trail.ts`, `CouncilPhase`). */
export type CouncilTrailPhase = "starting" | "forming" | "reviewing" | "writing";

/** The views the interface has names for; another is named by its place. */
export type CouncilPerspectiveLabel = "precision" | "lateral" | "practical" | "skeptic";

/** One view of the question, as the trail groups its steps. */
export interface CouncilTrailPerspective {
  id: string;
  label: CouncilPerspectiveLabel | null;
  /** Its place among the views, from 1. */
  position: number;
  formed: boolean;
  conclusion: string | null;
  reviewed: boolean;
  note: string | null;
}

export interface CouncilTrailProps {
  status: RunStatus;
  /** The student's question, as they asked it. */
  question: string;
  phase: CouncilTrailPhase;
  /** The views, in the order they were convened. */
  perspectives: readonly CouncilTrailPerspective[];
  /** Steps of real progress taken; only ever rises, so the working light laps on it alone (D8). */
  milestones?: number | undefined;
  /** The steps so far are still being read (a page opened while it runs). */
  reading?: boolean | undefined;
  /** The connection was lost and is being made again; Council goes on regardless. */
  reconnecting?: boolean | undefined;
  cancelling?: boolean | undefined;
  /** Stops it, while it waits or runs. */
  onCancel?: (() => void) | undefined;
  /** The student is elsewhere in Eulen when it finishes (15-sound.md §4). */
  away?: boolean | undefined;
  /** Whether the views are shown. Uncontrolled, they are until the answer is being written. */
  expanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** A stored answer's session: a session that kept no steps says so, in the placeholder's place. */
  stored?: boolean | undefined;
  /** A view's full take, behind "Read the full view", once the session has finished. */
  renderFullView?: ((perspective: CouncilTrailPerspective) => ReactNode) | undefined;
}

/** The Council trail's words over the app's, loaded with the component. */
export function CouncilTrailI18n({ children }: { children: ReactNode }) {
  return <MergedMessages catalog={COUNCIL_TRAIL_MESSAGES}>{children}</MergedMessages>;
}

/** A view's name: its label's words, or its place where the interface has none. */
export function perspectiveName(
  intl: IntlShape,
  perspective: Pick<CouncilTrailPerspective, "label" | "position">,
): string {
  return perspective.label === null
    ? intl.formatMessage({ id: "council.view.plain" }, { position: perspective.position })
    : intl.formatMessage({ id: `council.view.${perspective.label}` });
}

/** Council's three steps, as "Step 2 of 3" counts them. */
const STEP_OF_PHASE = { starting: 1, forming: 1, reviewing: 2, writing: 3 } as const;
const STEPS = 3;

/** Eulen's state at each step (17-character.md §4). */
const CHARACTER_OF_PHASE = {
  starting: "thinking",
  forming: "listening",
  reviewing: "working",
  writing: "working",
} as const satisfies Record<keyof typeof STEP_OF_PHASE, CharacterState>;

/**
 * A Council session's own surface for its student (components/CouncilTrail.md): the Run status card's
 * surface, holding the deliberation as it happens. One row per view: each forms its conclusion, then
 * attaches its review of the others; then Eulen writes the answer, and the views fold into a one-line
 * summary the student can open again, each full view one disclosure away.
 */
export function CouncilTrail(props: CouncilTrailProps) {
  return (
    <CouncilTrailI18n>
      <Trail {...props} />
    </CouncilTrailI18n>
  );
}

function stateOf(
  perspective: CouncilTrailPerspective,
  phase: CouncilTrailPhase,
  ended: boolean,
): PerspectiveState {
  if (!perspective.formed) return ended ? "unformed" : "forming";
  if (perspective.reviewed) return "reviewed";
  return phase === "reviewing" && !ended ? "reviewing" : "formed";
}

function Trail({
  status,
  question,
  phase,
  perspectives,
  milestones = 0,
  reading = false,
  reconnecting = false,
  cancelling,
  onCancel,
  away,
  expanded,
  onExpandedChange,
  stored = false,
  renderFullView,
}: CouncilTrailProps) {
  const intl = useIntl();
  const ended = status === "completed" || status === "cancelled" || status === "failed";
  const folded = phase === "writing" || ended;
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = expanded ?? chosen ?? !folded;
  const announcement = useFormedAnnouncement(perspectives, reading);
  // The views already there once the trail is read appear with it; only later ones come in. A page
  // opened mid-run is drawn before its read: what the read brings is not news.
  const [initial, setInitial] = useState<ReadonlySet<string> | null>(() =>
    reading ? null : new Set(perspectives.map((each) => each.id)),
  );
  if (initial === null && !reading) setInitial(new Set(perspectives.map((each) => each.id)));
  // The highest progress seen, so the working light only ever laps on new progress (D8).
  const [peak, setPeak] = useState(milestones);
  if (milestones > peak) setPeak(milestones);

  // A page opened mid-session has its views to read, not a convening to wait on.
  const current = reading && phase === "starting" ? "forming" : phase;
  // Eulen at the work (17-character.md §9): convening, it thinks; while the views form, it hears them
  // out; reviewing and writing, it reads.
  const character = CHARACTER_OF_PHASE[current];
  let words: string;
  let step: string | null = null;
  if (status === "queued") words = intl.formatMessage({ id: "run.queued" });
  else if (status === "failed") words = intl.formatMessage({ id: "run.failed" });
  else if (status === "cancelled") words = intl.formatMessage({ id: "run.council.stopped" });
  else if (status === "completed") words = intl.formatMessage({ id: "run.council.done" });
  else {
    words = intl.formatMessage({ id: `council.trail.${current}` });
    step = intl.formatMessage(
      { id: "run.council.step" },
      { step: STEP_OF_PHASE[current], total: STEPS },
    );
  }

  const formed = perspectives.filter((each) => each.formed).length;
  const reviewed = perspectives.some((each) => each.reviewed);

  return (
    <RunCard
      kind="council"
      className="eulen-trail eulen-council-trail"
      status={status}
      question={question}
      words={words}
      step={step}
      progress={Math.max(peak, milestones)}
      character={character}
      detail={
        reconnecting && !ended
          ? intl.formatMessage({ id: "council.trail.reconnecting" })
          : undefined
      }
      cancelling={cancelling}
      onCancel={onCancel}
      away={away}
    >
      {perspectives.length === 0 ? (
        stored ? (
          // The summary's line and the disclosure's height, as the placeholder kept them.
          <div className="eulen-trail-body">
            <p className="eulen-trail-summary" dir="auto">
              {intl.formatMessage({ id: "council.trail.unkept" })}
            </p>
            <span className="eulen-trail-unkept-space" aria-hidden="true" />
          </div>
        ) : null
      ) : (
        <div className="eulen-trail-body">
          {folded ? (
            <p className="eulen-trail-summary" dir="auto">
              {intl.formatMessage(
                { id: "council.trail.summary" },
                { count: formed, reviewed: reviewed ? "yes" : "no" },
              )}
            </p>
          ) : null}
          <Disclosure
            className="eulen-trail-disclosure"
            label={(isOpen) =>
              intl.formatMessage({ id: isOpen ? "council.trail.hide" : "council.trail.show" })
            }
            open={open}
            onOpenChange={(next) => {
              setChosen(next);
              onExpandedChange?.(next);
            }}
          >
            <ol
              className="eulen-trail-list"
              aria-label={intl.formatMessage({ id: "council.trail.steps" })}
            >
              {perspectives.map((each) => (
                <PerspectiveRow
                  key={each.id}
                  name={perspectiveName(intl, each)}
                  state={stateOf(each, phase, ended)}
                  conclusion={each.conclusion}
                  note={each.note}
                  entering={initial !== null && !initial.has(each.id)}
                  renderFullView={
                    renderFullView !== undefined && status === "completed" && each.formed
                      ? () => renderFullView(each)
                      : undefined
                  }
                />
              ))}
            </ol>
          </Disclosure>
        </div>
      )}
      {/* Each view forming, said once and politely; the steps are the card's own status line. */}
      <output className="eulen-visually-hidden">{announcement}</output>
    </RunCard>
  );
}

/**
 * What to say when views form: once, for the views formed since the trail was drawn (a page opened again
 * says nothing of what had already happened); several at once in one message. Reviews are not said one
 * by one: the step's change ("Reviewing each other’s views") is the card's status line.
 */
function useFormedAnnouncement(
  perspectives: readonly CouncilTrailPerspective[],
  reading: boolean,
): string {
  const intl = useIntl();
  const seen = useRef<ReadonlySet<string> | null>(null);
  const [said, setSaid] = useState("");
  useEffect(() => {
    // Until the trail is read, there is nothing to compare with: what the read brings is not news.
    if (reading) return;
    const before = seen.current;
    seen.current = new Set(perspectives.filter((each) => each.formed).map((each) => each.id));
    if (before === null) return;
    const formedNow = perspectives.filter((each) => each.formed && !before.has(each.id));
    if (formedNow.length === 0) return;
    // Isolated, so a name in the other direction cannot reorder the words around it.
    const named = formedNow.map((each) => isolate(perspectiveName(intl, each)));
    const [only] = named;
    if (formedNow.length === 1 && only !== undefined) {
      setSaid(intl.formatMessage({ id: "council.announce.formed" }, { view: only }));
      return;
    }
    setSaid(
      intl.formatMessage(
        { id: "council.announce.many" },
        { count: formedNow.length, views: intl.formatList(named, { type: "conjunction" }) },
      ),
    );
  }, [perspectives, reading, intl]);
  return said;
}
