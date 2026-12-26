import { Fragment, useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { middleOf } from "./nearest";
import { useEyes } from "./pause";
import { readingPoint, textBoxes } from "./reading";
import { useVisit } from "./visit";
import { fill, type NoteId, number, type StillUpWords } from "./words";
import "./draft.css";

const ORDER: readonly NoteId[] = ["opening", "very", "studies"];
/** The three notes with a change to take, and the one that asks for the visitor's own words. */
const TOTAL = ORDER.length + 1;
/** How long cut words take to leave the page (`--site-motion-fall`). */
const FALL_MS = 620;

type Decision = "falling" | "taken" | "kept";

/**
 * A draft with four notes on it. The visitor takes or keeps each one, as in the app, where nothing goes in
 * until it is accepted; the last asks for a line only they can write, and waits for it.
 */
export function Draft({ locale, words }: { locale: SiteLocale; words: StillUpWords["draft"] }) {
  const id = useId();
  const eyes = useEyes();
  const reduced = useReducedMotion();
  const { note: remember } = useVisit();
  const [decisions, setDecisions] = useState<Partial<Record<NoteId, Decision>>>({});
  const [ending, setEnding] = useState("");
  const [finished, setFinished] = useState(false);
  const [said, setSaid] = useState("");
  const paper = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const current = ORDER.find((note) => decisions[note] === undefined);
  const n = current === undefined ? TOTAL : ORDER.indexOf(current) + 1;
  const note = current === undefined ? null : words.notes[current];
  const rtl = SITE_LOCALES[locale].dir === "rtl";

  // The eyes rest on the words the note is about, and follow the visitor's own as they are written.
  const about = finished ? null : (current ?? "ending");
  useEffect(() => {
    if (about === null) {
      eyes.lookAt({ kind: "pointer" });
      return;
    }
    const find = () => paper.current?.querySelector(`[data-note="${about}"]`) ?? null;
    if (about !== "ending") {
      eyes.lookAt({ kind: "at", point: () => middleOf(find()) });
      return;
    }
    eyes.lookAt({
      kind: "at",
      point: () => {
        const line = find();
        return line === null ? null : readingPoint(textBoxes(line).slice(-1), 1, rtl);
      },
      moving: () => field.current !== null && document.activeElement === field.current,
    });
  }, [eyes, about, rtl]);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** The control that was pressed goes with what it was for: the keyboard carries on from its panel. */
  const carryOn = () => requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));

  const decide = (take: boolean) => {
    if (current === undefined) return;
    remember((visit) => (take ? { taken: visit.taken + 1 } : { kept: visit.kept + 1 }));
    setSaid(take ? words.taken : words.kept);
    eyes.play(take ? "yes" : "wink");
    setDecisions((all) => ({ ...all, [current]: take ? (reduced ? "taken" : "falling") : "kept" }));
    if (n === ORDER.length) carryOn();
    if (!take || reduced) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(
      // Words cut one after another land together: whatever is still falling has fallen by now.
      () =>
        setDecisions(
          (all) =>
            Object.fromEntries(
              Object.entries(all).map(([key, now]) => [key, now === "falling" ? "taken" : now]),
            ) as typeof all,
        ),
      FALL_MS,
    );
  };

  const finish = (theirs: boolean) => {
    const line = ending.trim();
    if (theirs && line === "") return;
    remember(theirs ? { ending: line } : (visit) => ({ kept: visit.kept + 1 }));
    if (!theirs) setEnding("");
    setSaid(theirs ? words.ending.thanks : words.kept);
    setFinished(true);
    carryOn();
    eyes.play("hop");
    eyes.pose({ lidLeft: 1, lidRight: 1, smile: 1 });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => eyes.pose({ lidLeft: 0, lidRight: 0, smile: 0 }), 1_400);
  };

  const again = () => {
    remember({ taken: 0, kept: 0, ending: "" });
    setDecisions({});
    setEnding("");
    setFinished(false);
    setSaid("");
    carryOn();
  };

  const marked = (which: NoteId) => {
    const { was, becomes } = words.notes[which];
    const decision = decisions[which];
    if (decision === "kept") return was;
    if (decision === "taken") {
      return becomes === "" ? null : <span className="up-draft-new">{becomes}</span>;
    }
    if (decision === "falling") {
      return (
        <span className="up-draft-falling" aria-hidden="true">
          {was.split(/(?<= )/).map((word, index) => (
            // A fixed string's own words, in order; the same one can come twice.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index}>{word}</span>
          ))}
        </span>
      );
    }
    return which === current ? (
      <mark data-note={which}>{was}</mark>
    ) : (
      <span className="up-draft-later">{was}</span>
    );
  };

  const typed = ending.trim() !== "";
  return (
    <section className="up-draft" aria-labelledby={`${id}-title`}>
      <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
      <p className="up-lead up-draft-lead">{words.lead}</p>
      <div className="up-draft-desk">
        <div ref={paper} className="up-draft-paper">
          <p className="up-draft-file">{words.file}</p>
          <p className="up-draft-text">
            {words.paragraph.map((piece) =>
              typeof piece === "string" ? (
                piece
              ) : (
                <Fragment key={piece.note}>{marked(piece.note)}</Fragment>
              ),
            )}
            {typed ? (
              <bdi className="up-draft-new" data-note="ending">
                {ending}
              </bdi>
            ) : current === undefined && !finished ? (
              <mark data-note="ending">{words.ending.was}</mark>
            ) : (
              <span className={finished ? undefined : "up-draft-later"}>{words.ending.was}</span>
            )}
          </p>
        </div>
        <div ref={panel} tabIndex={-1} className="up-draft-note" data-asking="">
          <output className="up-draft-told">
            <span className="up-draft-said">{said}</span>
            {finished ? null : (
              <span className="up-small">
                {fill(words.noteOf, { n: number(locale, n), total: number(locale, TOTAL) })}
              </span>
            )}
            <span className="up-draft-says">
              {finished ? words.done : (note?.says ?? words.ending.says)}
            </span>
          </output>
          {finished ? (
            <button type="button" className="up-link" onClick={again}>
              {words.again}
            </button>
          ) : note === null ? (
            <form
              className="up-draft-ending"
              onSubmit={(event) => {
                event.preventDefault();
                finish(true);
              }}
            >
              <label htmlFor={`${id}-ending`}>{words.ending.label}</label>
              <input
                ref={field}
                id={`${id}-ending`}
                type="text"
                maxLength={140}
                autoComplete="off"
                dir="auto"
                placeholder={words.ending.placeholder}
                value={ending}
                onChange={(event) => setEnding(event.target.value)}
              />
              <div className="up-actions">
                <button type="submit" className="up-button" disabled={!typed}>
                  {words.ending.use}
                </button>
                <button type="button" className="up-link" onClick={() => finish(false)}>
                  {words.keep}
                </button>
              </div>
            </form>
          ) : (
            <div className="up-actions">
              <button type="button" className="up-button" onClick={() => decide(true)}>
                {note.take}
              </button>
              <button type="button" className="up-link" onClick={() => decide(false)}>
                {words.keep}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
