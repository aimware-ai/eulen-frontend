import { LocateFixed } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { CssVariables } from "../../../../src/lib/layout/css-variables";
import { IntlProvider, useIntl } from "react-intl";
import { Badge } from "../../../../src/components/badge";
import { Button } from "../../../../src/components/button";
import { compose, type Stretch } from "../../../../src/features/writer/diff";
import { type Decision, ReviewView } from "../../../../src/features/writer/Review";
import type { KindViews } from "../../../../src/features/writer/views";
import "../../../../src/features/writer/writer.css";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { middleOf } from "./nearest";
import { PenMarks } from "../pen-marks/PenMarks";
import { useEyes } from "./use-eyes";
import { onScreen } from "./play";
import { readingPoint, textBoxes } from "./reading";
import { useVisit } from "./visit";
import { useSmall } from "./small";
import type { DraftChange, DraftCriterion, StillUpWords } from "./words";

/** How long cut words take to leave the page (`--site-motion-fall`). */
const FALL_MS = 620;
/** The words that would go, in a change not yet decided. */
const UNDECIDED = ".eulen-writer-change:not([data-decision]) .eulen-writer-del";

/** A paragraph of the draft, as it was or as Eulen suggests it; the last one is never Eulen's to change. */
type Paragraph =
  { kind: "change"; change: DraftChange; taken: boolean } | { kind: "ending"; text: string };

/** Words cut from the page, which fall off it and are gone. */
function Falling({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), FALL_MS);
    return () => clearTimeout(timer);
  }, []);
  if (gone || reduced) return null;
  return (
    <span className="up-draft-falling" aria-hidden="true">
      {text.split(/(?<= )/).map((word, index) => (
        // A fixed string's own words, in order; the same one can come twice.
        // oxlint-disable-next-line react/no-array-index-key
        <span key={index}>{word}</span>
      ))}
    </span>
  );
}

/** Paragraphs as they stand once the review is over. */
function Paragraphs({ units, falling = false }: { units: Paragraph[]; falling?: boolean }) {
  return units.map((unit) =>
    unit.kind === "ending" ? (
      <p key="ending" className="eulen-writer-p" dir="auto" data-about="ending">
        {unit.text}
      </p>
    ) : (
      <p key={unit.change.id} className="eulen-writer-p" dir="auto">
        {unit.change.before}
        {unit.taken ? (
          <>
            {falling ? <Falling text={unit.change.was} /> : null}
            {unit.change.becomes}
          </>
        ) : (
          <span data-about={unit.change.id}>{unit.change.was}</span>
        )}
        {unit.change.after}
      </p>
    ),
  );
}

/** What a decision in the review leaves: the words that were cut fall away first. */
const Decided = ({ units }: { units: Paragraph[] }) => <Paragraphs units={units} falling />;

/** One change, as the Writer draws it: what goes struck through, what comes in underlined, each also said. */
function Change({ removed }: { removed: Paragraph[] }) {
  const intl = useIntl();
  return removed.map((unit) =>
    unit.kind === "ending" ? null : (
      <div key={unit.change.id} className="eulen-writer-change-body">
        <p className="eulen-writer-p" dir="auto">
          {unit.change.before}
          <del className="eulen-writer-del">
            <bdi className="eulen-visually-hidden">
              {intl.formatMessage({ id: "writer.review.removed" })}
            </bdi>
            <span data-about={unit.change.id}>{unit.change.was}</span>
          </del>
          {unit.change.becomes === "" ? null : (
            <ins className="eulen-writer-ins">
              <bdi className="eulen-visually-hidden">
                {intl.formatMessage({ id: "writer.review.added" })}
              </bdi>
              {unit.change.becomes}
            </ins>
          )}
          {unit.change.after}
        </p>
      </div>
    ),
  );
}

const VIEWS: KindViews<Paragraph> = {
  reading: true,
  Same: Paragraphs,
  Units: Decided,
  Change,
};

/** Eulen's feedback on the draft, in the Writer's own markup and styles (`FeedbackPanel.tsx`). */
function Feedback({
  criteria,
  quoteOf,
  gone,
  onShow,
}: {
  criteria: readonly DraftCriterion[];
  quoteOf: (about: DraftCriterion["about"]) => string;
  /** What was asked for is no longer in the document. */
  gone: boolean;
  onShow: (about: DraftCriterion["about"]) => void;
}) {
  const intl = useIntl();
  const id = useId();
  const t = (key: string) => intl.formatMessage({ id: key });
  return (
    <section
      className="up-draft-card eulen-writer-panel eulen-writer-feedback"
      aria-labelledby={id}
    >
      <h3 id={id} className="eulen-writer-panel-title">
        {t("writer.feedback.title")}
      </h3>
      <ol className="eulen-writer-criteria">
        {criteria.map((criterion, index) => (
          <li
            key={criterion.about}
            className="eulen-writer-criterion"
            data-of={criterion.about}
            style={{ "--at": index } as CssVariables}
          >
            <h3 dir="auto">{criterion.name}</h3>
            <p className="eulen-writer-criterion-level">
              <Badge variant={criterion.level === "beginning" ? "neutral" : "warning"}>
                {t(`writer.feedback.level.${criterion.level}`)}
              </Badge>
            </p>
            <ul className="eulen-writer-points">
              <li>
                <p dir="auto">{criterion.says}</p>
                <blockquote dir="auto">{quoteOf(criterion.about)}</blockquote>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={<LocateFixed strokeWidth={2} />}
                  onClick={() => onShow(criterion.about)}
                >
                  {t("writer.feedback.show")}
                </Button>
              </li>
            </ul>
            {criterion.next === undefined ? null : (
              <div className="eulen-writer-said">
                <h4>{t("writer.feedback.next")}</h4>
                <p dir="auto">{criterion.next}</p>
              </div>
            )}
          </li>
        ))}
      </ol>
      <output className="eulen-writer-muted up-draft-gone">
        {gone ? t("writer.feedback.quoteGone") : null}
      </output>
    </section>
  );
}

/**
 * A draft in the app's Writer: Eulen's suggestion, reviewed in the app's own review (`Review.tsx`), and its
 * feedback, which quotes the student's words. Nothing goes in until it is accepted, and the last line is the
 * visitor's to write.
 */
export function Draft({ locale, words }: { locale: SiteLocale; words: StillUpWords["draft"] }) {
  const id = useId();
  const eyes = useEyes();
  const { note: remember } = useVisit();
  /** Each new start is a new review, with nothing decided. */
  const [round, setRound] = useState(0);
  const [applied, setApplied] = useState<{ units: Paragraph[]; taken: number } | null>(null);
  const [ending, setEnding] = useState(words.ending.was);
  const [gone, setGone] = useState(false);
  /** Whether the cards are still to come into view, are coming, or are simply there (without scripts). */
  const [entrance, setEntrance] = useState<"waiting" | "arriving" | undefined>(undefined);
  const page = useRef<HTMLElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const rtl = SITE_LOCALES[locale].dir === "rtl";
  const small = useSmall();

  const stretches = useMemo(
    (): Stretch<Paragraph>[] => [
      ...words.changes
        .filter((change) => !small || change.id !== "very")
        .map((change, index) => ({
          kind: "change" as const,
          index,
          hunk: {
            at: index,
            removed: [{ kind: "change" as const, change, taken: false }],
            added: [{ kind: "change" as const, change, taken: true }],
          },
        })),
      { kind: "same", units: [{ kind: "ending", text: words.ending.was }] },
    ],
    [words, small],
  );
  // The two changes speak for the other remarks; the last line's is the one that asks something of the visitor.
  const feedback = small
    ? words.feedback.filter(({ about }) => about === "ending")
    : words.feedback;

  useEffect(() => {
    const element = desk.current;
    if (element === null) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          // Already in sight as this code arrives, it is simply there.
          setEntrance((now) => (now === undefined && entries.some(onScreen) ? now : "waiting"));
          return;
        }
        observer.disconnect();
        setEntrance((now) => (now === "waiting" ? "arriving" : now));
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The eyes rest on the first change still to decide; with none left, on the visitor.
  const lookOn = useCallback(() => {
    const open = () => paper.current?.querySelector(UNDECIDED) ?? null;
    if (open() === null) eyes.lookAt({ kind: "pointer" });
    else eyes.lookAt({ kind: "at", point: () => middleOf(open()) });
  }, [eyes]);
  useEffect(lookOn, [lookOn]);

  const finish = (decisions: ReadonlyMap<number, Decision>) => {
    const taken = new Set(
      [...decisions].filter(([, decision]) => decision === "accept").map(([index]) => index),
    );
    remember({ taken: taken.size, kept: decisions.size - taken.size });
    setGone(false);
    setApplied({ units: compose(stretches, taken), taken: taken.size });
    eyes.play("yes");
    // Finish goes with the review: the keyboard carries on where the visitor's own line is written.
    requestAnimationFrame(() => {
      const line = field.current;
      if (line === null) return;
      line.focus({ preventScroll: true });
      line.select();
      eyes.lookAt({
        kind: "at",
        point: () => readingPoint(textBoxes(line.parentElement!).slice(-1), 0.5, rtl),
        moving: () => document.activeElement === line,
      });
    });
  };

  const show = (about: DraftCriterion["about"]) => {
    if (about === "ending" && field.current !== null) {
      setGone(false);
      field.current.focus();
      field.current.select();
      return;
    }
    const found = paper.current?.querySelector(`[data-about="${about}"]`) ?? null;
    setGone(found === null);
    if (found === null) {
      eyes.play("no");
      return;
    }
    // As in the Writer, the words are selected where they stand.
    getSelection()?.selectAllChildren(found);
    found.scrollIntoView({ block: "nearest" });
    eyes.lookAt({ kind: "at", point: () => middleOf(found.isConnected ? found : null) });
  };

  const again = () => {
    remember({ taken: 0, kept: 0, ending: "" });
    setApplied(null);
    setEnding(words.ending.was);
    setGone(false);
    setRound((now) => now + 1);
    requestAnimationFrame(() => {
      paper.current?.focus({ preventScroll: true });
      lookOn();
    });
  };

  const theirs = ending.trim() !== "" && ending !== words.ending.was;
  const quoteOf = (about: DraftCriterion["about"]) =>
    about === "ending"
      ? words.ending.was
      : (words.changes.find((change) => change.id === about)?.was.trim() ?? "");

  return (
    <section ref={page} className="up-draft" aria-labelledby={`${id}-title`}>
      <PenMarks root={page} />
      <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} pen={1} />
      <p className="up-lead up-draft-lead">
        <span data-for="wide">{words.lead}</span>
        <span data-for="small">{words.leadSmall}</span>
      </p>
      <IntlProvider
        locale={LOCALES[locale].intlLocale}
        defaultLocale="en"
        messages={{ ...words.app }}
      >
        <div ref={desk} className="up-draft-desk" data-entrance={entrance} data-asking="wide">
          <div
            ref={paper}
            tabIndex={-1}
            className="up-draft-card up-draft-paper"
            // The document and what is done to it, not a form's fieldset.
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="group"
            aria-label={words.file}
          >
            <p className="up-draft-file" dir="auto">
              {words.file}
            </p>
            {applied === null ? (
              // The review decides for itself; its buttons' presses are watched for the eyes alone.
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
              <div
                onClick={(event) => {
                  const button =
                    event.target instanceof Element ? event.target.closest("button") : null;
                  if (button === null) return;
                  requestAnimationFrame(() => {
                    const decision =
                      button.closest<HTMLElement>("[data-decision]")?.dataset["decision"];
                    if (decision !== undefined) eyes.play(decision === "accept" ? "yes" : "wink");
                    lookOn();
                  });
                }}
              >
                <ReviewView
                  // A review of other changes is another review, with nothing decided.
                  key={`${round}-${small}`}
                  stretches={stretches}
                  views={VIEWS}
                  proposal={{ instruction: words.asked }}
                  busy={false}
                  onFinish={finish}
                  // Offered only for a suggestion with nothing in it, which this one never is.
                  onDismiss={again}
                />
              </div>
            ) : (
              <div className="eulen-writer-surface eulen-writer-readonly" data-reading-text="">
                <Paragraphs units={applied.units.filter((unit) => unit.kind !== "ending")} />
                <div className="up-draft-line eulen-writer-p" data-value={ending}>
                  <textarea
                    ref={field}
                    aria-label={words.ending.label}
                    rows={1}
                    maxLength={140}
                    autoComplete="off"
                    dir="auto"
                    value={ending}
                    onChange={(event) => {
                      const line = event.target.value.replace(/\n/g, " ");
                      setEnding(line);
                      remember({ ending: line === words.ending.was ? "" : line.trim() });
                    }}
                  />
                </div>
              </div>
            )}
          </div>
          <Feedback criteria={feedback} quoteOf={quoteOf} gone={gone} onShow={show} />
        </div>
        <div className="up-draft-foot">
          <output className="up-draft-told">
            {applied === null ? null : (
              <>
                <Said
                  id={applied.taken > 0 ? "writer.review.applied" : "writer.review.discarded"}
                />
                <span>{theirs ? words.thanks : words.yours}</span>
              </>
            )}
          </output>
          {applied === null ? null : (
            <button type="button" className="up-link" onClick={again}>
              {words.again}
            </button>
          )}
          <p className="up-small up-draft-plan">{words.plan}</p>
        </div>
      </IntlProvider>
    </section>
  );
}

function Said({ id }: { id: string }) {
  return <span className="up-said">{useIntl().formatMessage({ id })}</span>;
}
