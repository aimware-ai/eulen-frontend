import {
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleQuestionMark,
  CircleSlash,
  Search,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { isolate } from "../../lib/i18n/isolate";
import { Disclosure } from "../disclosure";
import { MergedMessages } from "./MergedMessages";
import { RunCard, type RunStatus } from "./RunCard";
import { TRAIL_MESSAGES } from "./trail-messages";
import "./research-trail.css";

/** Where one part of the question stands (eulen-backend `SubQuestionState`, and before any look). */
export type ResearchTrailState =
  "waiting" | "working" | "supported" | "open" | "unresolved" | "other" | "settled";

/** One part of the question, as the trail groups its steps (`features/research/trail.ts`). */
export interface ResearchTrailQuestion {
  /** The sub-question's id, or null for the question as a whole. */
  id: string | null;
  /** The plan's words for it; null for the question as a whole, or a part no plan named. */
  text: string | null;
  state: ResearchTrailState;
  /** The search it is making now, while it works. */
  query: string | null;
  /** The titles of the sources read for it. */
  sources: readonly string[];
  /** The sentence its last look ended with, or null: the trail's own words then. */
  note: string | null;
}

export interface ResearchTrailProps {
  status: RunStatus;
  /** The student's question, as they asked it. */
  question: string;
  /** Its parts, each with where it stands; planned ones in plan order. */
  questions: readonly ResearchTrailQuestion[];
  /** The run set sub-questions. */
  planned: boolean;
  /** The report is being written. */
  writing: boolean;
  /** Sources read in all. */
  sources: number;
  /**
   * How many steps of real progress the run has taken: its plans, each look's end and the writing.
   * Only ever rises, so the working light laps on progress and never on a part searching again (D8).
   */
  milestones?: number | undefined;
  /**
   * The run's steps so far are still being read (a page opened while it runs): it says it researches,
   * never that it is planning, which it may be long past.
   */
  reading?: boolean | undefined;
  /** The connection to the run was lost and is being made again; the run goes on regardless. */
  reconnecting?: boolean | undefined;
  cancelling?: boolean | undefined;
  /** Stops it, while it waits or runs. */
  onCancel?: (() => void) | undefined;
  /** The student is elsewhere in Eulen when it finishes (15-sound.md §4). */
  away?: boolean | undefined;
  /**
   * Whether the steps are shown. Uncontrolled, they are while the research runs, and fold away once
   * the report is being written or the run has ended.
   */
  expanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /**
   * A stored report's run (`ReportTrail`): its place is the loading placeholder's, line for line, so
   * a run that kept no steps (one from before steps were kept) says so there, never drawing less.
   */
  stored?: boolean | undefined;
}

/** The trail's words over the app's, loaded with the component (`trail-messages.ts`). */
export function TrailI18n({ children }: { children: ReactNode }) {
  return <MergedMessages catalog={TRAIL_MESSAGES}>{children}</MergedMessages>;
}

/**
 * A Deep research run's own surface for its student (components/ResearchTrail.md): the Run status
 * card's surface, holding the run's work as it happens, grouped by the parts of the question: each
 * with where it stands, the search it is making now (never a log of every query), the sources read
 * for it behind a disclosure, and the sentence its look ended with. Once the report is being written,
 * the steps fold into a one-line summary the student can open again.
 */
export function ResearchTrail(props: ResearchTrailProps) {
  return (
    <TrailI18n>
      <Trail {...props} />
    </TrailI18n>
  );
}

const SETTLED: ReadonlySet<ResearchTrailState> = new Set([
  "supported",
  "open",
  "unresolved",
  "other",
  "settled",
]);

function Trail({
  status,
  question,
  questions,
  planned,
  writing,
  sources,
  milestones = 0,
  reading = false,
  reconnecting = false,
  cancelling,
  onCancel,
  away,
  expanded,
  onExpandedChange,
  stored = false,
}: ResearchTrailProps) {
  const intl = useIntl();
  const ended = status === "completed" || status === "cancelled" || status === "failed";
  const folded = writing || ended;
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = expanded ?? chosen ?? !folded;
  const announcement = useSettleAnnouncement(questions);
  // The parts already there when the trail was drawn appear with it; only later ones come in.
  const [initial] = useState<ReadonlySet<string>>(
    () => new Set(questions.map((each) => each.id ?? "")),
  );

  // Eulen at the work (17-character.md §9): thinking while it plans, reading once it has parts to look
  // into, a page opened mid-run, or the report to write.
  const planning = !writing && !planned && questions.length === 0 && !reading;
  const character = planning ? "thinking" : "working";

  let words: string;
  if (status === "queued") words = intl.formatMessage({ id: "run.queued" });
  else if (status === "failed") words = intl.formatMessage({ id: "run.failed" });
  else if (status === "cancelled") words = intl.formatMessage({ id: "trail.stopped" });
  else if (status === "completed") words = intl.formatMessage({ id: "trail.done" });
  else if (writing) words = intl.formatMessage({ id: "trail.writing" });
  else if (planned)
    words = intl.formatMessage(
      { id: "trail.researching" },
      { count: questions.filter((each) => each.id !== null).length },
    );
  else if (questions.length > 0 || reading)
    words = intl.formatMessage({ id: "trail.researchingWhole" });
  else words = intl.formatMessage({ id: "trail.planning" });

  // The highest progress seen: a resumed run's reset can take steps away, and redoing them is not news.
  const [peak, setPeak] = useState(milestones);
  if (milestones > peak) setPeak(milestones);
  const planCount = questions.filter((each) => each.id !== null).length;

  return (
    <RunCard
      kind="research"
      className="eulen-trail"
      status={status}
      question={question}
      words={words}
      // Real progress, which only rises: the plans, each look's end, and the writing (D8).
      progress={Math.max(peak, milestones)}
      character={character}
      detail={reconnecting && !ended ? intl.formatMessage({ id: "trail.reconnecting" }) : undefined}
      cancelling={cancelling}
      onCancel={onCancel}
      away={away}
    >
      {questions.length === 0 ? (
        stored ? (
          // The summary's line and the disclosure's height, as the placeholder kept them; nothing to
          // open, so no control is offered (ResearchTrail.md, Behavior 7).
          <div className="eulen-trail-body">
            <p className="eulen-trail-summary" dir="auto">
              {intl.formatMessage({ id: "trail.unkept" })}
            </p>
            <span className="eulen-trail-unkept-space" aria-hidden="true" />
          </div>
        ) : null
      ) : (
        <div className="eulen-trail-body">
          {folded ? (
            <p className="eulen-trail-summary" dir="auto">
              {intl.formatMessage(
                { id: "trail.summary" },
                { planned: planned ? "yes" : "no", questions: planCount, sources },
              )}
            </p>
          ) : null}
          <Disclosure
            className="eulen-trail-disclosure"
            label={(isOpen) => intl.formatMessage({ id: isOpen ? "trail.hide" : "trail.show" })}
            open={open}
            onOpenChange={(next) => {
              setChosen(next);
              onExpandedChange?.(next);
            }}
          >
            <ol className="eulen-trail-list" aria-label={intl.formatMessage({ id: "trail.steps" })}>
              {questions.map((each) => (
                <TrailRow
                  key={each.id ?? ""}
                  question={each}
                  entering={!initial.has(each.id ?? "")}
                />
              ))}
            </ol>
          </Disclosure>
        </div>
      )}
      {/* Each part's look ending, said once and politely; never each search (ResearchTrail.md). */}
      <output className="eulen-visually-hidden">{announcement}</output>
    </RunCard>
  );
}

const ICONS = {
  waiting: CircleDashed,
  working: Search,
  supported: CircleCheck,
  open: CircleQuestionMark,
  unresolved: CircleSlash,
  other: CircleDot,
  settled: CircleDot,
} as const satisfies Record<ResearchTrailState, unknown>;

/** The words for a part with no plan text: the whole question, or a part no plan named. */
function useQuestionText(question: ResearchTrailQuestion): string {
  const intl = useIntl();
  if (question.text !== null) return question.text;
  return intl.formatMessage({ id: question.id === null ? "trail.whole" : "trail.part" });
}

function TrailRow({ question, entering }: { question: ResearchTrailQuestion; entering: boolean }) {
  const intl = useIntl();
  // The line's first words arrive with the row; a later search or the look's end comes in quietly.
  const lineKey = question.state === "working" ? `q:${question.query ?? ""}` : question.state;
  const [firstLine] = useState(lineKey);
  const lineChanged = firstLine !== lineKey;
  const text = useQuestionText(question);
  const Icon = ICONS[question.state];
  const stateWords = intl.formatMessage({
    id: `trail.state.${question.state === "other" ? "settled" : question.state}`,
  });

  let line: ReactNode;
  switch (question.state) {
    case "waiting":
      line = intl.formatMessage({ id: "trail.q.waiting" });
      break;
    case "working":
      line =
        question.query === null
          ? intl.formatMessage({ id: "trail.q.reading" })
          : intl.formatMessage(
              { id: "trail.q.searching" },
              // The query is the run's own words, in its own direction (CLAUDE.md §5).
              { query: <bdi dir="auto">{question.query}</bdi> },
            );
      break;
    default:
      line = question.note ?? intl.formatMessage({ id: noteFallback(question.state) });
  }

  return (
    <li
      className="eulen-trail-row"
      data-state={question.state}
      data-entering={entering ? "" : undefined}
    >
      <span className="eulen-trail-icon" aria-hidden="true">
        <Icon strokeWidth={2} />
      </span>
      <div className="eulen-trail-text">
        <p className="eulen-trail-question" dir="auto">
          {text} <span className="eulen-visually-hidden">{stateWords}</span>
        </p>
        <p
          // A new search, or the look's end, replaces the line: it comes in quietly.
          key={lineKey}
          className="eulen-trail-line"
          data-entering={lineChanged ? "" : undefined}
          dir="auto"
        >
          {line}
        </p>
        {question.sources.length === 0 ? null : (
          <Disclosure
            className="eulen-trail-sources"
            // Named with its part, so a list of rows' "2 sources" can be told apart by ear.
            label={intl.formatMessage(
              { id: "trail.sources" },
              {
                count: question.sources.length,
                part: isolate(text),
                hidden: visuallyHidden,
              },
            )}
          >
            <ul className="eulen-trail-source-list">
              {question.sources.map((title, index) => (
                // A title can repeat (two documents of one name); their order never changes.
                // oxlint-disable-next-line react/no-array-index-key -- titles are not unique; the list only grows at its end
                <li key={`${index}:${title}`} dir="auto">
                  {title}
                </li>
              ))}
            </ul>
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

function noteFallback(state: ResearchTrailState): string {
  switch (state) {
    case "supported":
      return "trail.q.supported";
    case "open":
      return "trail.q.open";
    case "unresolved":
      return "trail.q.unresolved";
    default:
      return "trail.q.settled";
  }
}

/**
 * What to say when parts' looks end: once, for the parts whose state changed to where a look ended
 * since the trail was drawn (a page opened again says nothing of what had already happened). A round's
 * notes, or one note's `states`, can settle several parts at once: all are said, in one message. The
 * start and the end of the run are the card's own status line.
 */
function useSettleAnnouncement(questions: readonly ResearchTrailQuestion[]): string {
  const intl = useIntl();
  const seen = useRef<Map<string, ResearchTrailState> | null>(null);
  const [said, setSaid] = useState("");
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(questions.map((each) => [each.id ?? "", each.state]));
    if (before === null) return;
    const settledNow = questions.filter(
      (each) => SETTLED.has(each.state) && before.get(each.id ?? "") !== each.state,
    );
    if (settledNow.length === 0) return;
    // Isolated, so a part in the other direction cannot reorder the words around it.
    const named = settledNow.map((each) =>
      isolate(
        each.text ?? intl.formatMessage({ id: each.id === null ? "trail.whole" : "trail.part" }),
      ),
    );
    const [only] = settledNow;
    if (settledNow.length === 1 && only !== undefined) {
      const state = only.state === "other" ? "settled" : only.state;
      setSaid(intl.formatMessage({ id: `trail.announce.${state}` }, { question: named[0] }));
      return;
    }
    setSaid(
      intl.formatMessage(
        { id: "trail.announce.many" },
        { count: settledNow.length, parts: intl.formatList(named, { type: "conjunction" }) },
      ),
    );
  }, [questions, intl]);
  return said;
}
