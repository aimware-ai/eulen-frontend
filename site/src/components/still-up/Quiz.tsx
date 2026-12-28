import { useEffect, useId, useRef, useState } from "react";
import { prefersReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import { Headline } from "./Headline";
import { Owl } from "./Owl";
import { useEyes } from "./use-eyes";
import { easeInOut } from "./pull-back";
import { useVisit } from "./visit";
import { fill, number, type StillUpWords } from "./words";

/** How far an owl's head turns, as the page in `Show` says, and how near a guess counts as knowing it. */
const TURN = 270;
const NEAR = 15;
const TURN_MS = 900;
/** How long the right turn is held, to be looked at, before Eulen faces the visitor again. */
const HOLD_MS = 900;

/**
 * Counts a value from one number to another over a time, a frame at a time, and says when it is there;
 * returns the way to stop. With motion reduced it is there at once.
 */
function count(
  { from, to, wait = 0 }: { from: number; to: number; wait?: number },
  each: (value: number) => void,
  done?: () => void,
): () => void {
  if (prefersReducedMotion()) {
    each(to);
    done?.();
    return () => undefined;
  }
  const start = performance.now() + wait;
  let request = requestAnimationFrame(function step(now) {
    const t = Math.min(1, Math.max(0, (now - start) / TURN_MS));
    each(from + (to - from) * easeInOut(t));
    if (t < 1) request = requestAnimationFrame(step);
    else done?.();
  });
  return () => cancelAnimationFrame(request);
}

/**
 * Three questions on the page Eulen just read. The first is answered on Eulen itself: the visitor turns
 * its head as far as they think an owl's goes.
 */
export function Quiz({ locale, words }: { locale: SiteLocale; words: StillUpWords["quiz"] }) {
  const id = useId();
  const eyes = useEyes({ gazeX: -0.4 });
  const { note } = useVisit();
  const [step, setStep] = useState(0);
  const [turn, setTurn] = useState(0);
  const [guess, setGuess] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const stopTurning = useRef<() => void>(undefined);
  const ask = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLElement>(null);

  useEffect(() => () => stopTurning.current?.(), []);

  const react = (right: boolean) => {
    if (right) {
      eyes.play("hop");
      eyes.pose({ lidLeft: 1, lidRight: 1, smile: 1 });
    } else {
      eyes.play("no");
    }
  };

  /** The head goes to where an owl's stops, stays to be seen there, and comes back round with an answer. */
  const check = () => {
    const right = Math.abs(turn - TURN) <= NEAR;
    setGuess(turn);
    if (right) setScore((value) => value + 1);
    stopTurning.current?.();
    stopTurning.current = count({ from: turn, to: TURN }, setTurn, () => {
      stopTurning.current = count({ from: TURN, to: 0, wait: HOLD_MS }, setTurn, () =>
        react(right),
      );
    });
  };

  const go = (to: number) => {
    eyes.pose({ lidLeft: 0, lidRight: 0, smile: 0 });
    stopTurning.current?.();
    if (turn !== 0) stopTurning.current = count({ from: turn, to: 0 }, setTurn);
    setPicked(null);
    setStep(to);
    if (to > words.questions.length) note({ score });
    // The question is what comes next, for the keyboard and for a screen reader.
    requestAnimationFrame(() => ask.current?.focus({ preventScroll: true }));
  };

  const again = () => {
    setGuess(null);
    setScore(0);
    go(0);
  };

  const degrees = fill(words.turn.value, { degrees: number(locale, Math.round(turn)) });
  const question = words.questions[step - 1];
  const last = step === words.questions.length;

  return (
    <section ref={page} id="quiz" className="up-quiz" aria-labelledby={`${id}-title`}>
      <PenMarks root={page} />
      <div className="up-quiz-side">
        <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={null} />
        <div className="up-quiz-card" data-asking="wide">
          {step === 0 ? (
            <>
              <p className="up-lead">{words.lead}</p>
              <h3 ref={ask} tabIndex={-1} className="up-quiz-ask">
                {words.turn.ask}
              </h3>
              {guess === null ? (
                <div className="up-quiz-turn">
                  <label className="up-said" htmlFor={`${id}-turn`}>
                    {words.turn.label}
                  </label>
                  <input
                    id={`${id}-turn`}
                    type="range"
                    min={0}
                    max={360}
                    step={5}
                    value={Math.round(turn)}
                    aria-valuetext={degrees}
                    onChange={(event) => setTurn(event.target.valueAsNumber)}
                  />
                  <div className="up-actions">
                    <button type="button" className="up-button" onClick={check}>
                      {words.turn.check}
                    </button>
                    <output className="up-quiz-degrees" htmlFor={`${id}-turn`}>
                      {degrees}
                    </output>
                  </div>
                </div>
              ) : (
                <Reply
                  answer={fill(words.turn.value, { degrees: number(locale, TURN) })}
                  right={Math.abs(guess - TURN) <= NEAR}
                  text={
                    Math.abs(guess - TURN) <= NEAR
                      ? words.turn.right
                      : guess < TURN
                        ? words.turn.short
                        : words.turn.far
                  }
                  action={words.next}
                  onAction={() => go(1)}
                />
              )}
            </>
          ) : question === undefined ? (
            <>
              <div className="up-quiz-result">
                <h3 ref={ask} tabIndex={-1} className="up-quiz-score up-display">
                  {fill(words.score, { score: number(locale, score) })}
                </h3>
                {score === 0 ? null : (
                  <div className="up-quiz-stars" aria-hidden="true">
                    {Array.from({ length: score }, (_, index) => (
                      <span
                        key={index}
                        {...penMark("star", { delay: 250 + index * 260, scale: 1.8 })}
                      />
                    ))}
                  </div>
                )}
              </div>
              <p className="up-quiz-ask">{words.results[score]}</p>
              <p>{words.after}</p>
              <p className="up-small">{words.plan}</p>
              <button type="button" className="up-link" onClick={again}>
                {words.again}
              </button>
            </>
          ) : (
            <>
              <h3 ref={ask} tabIndex={-1} className="up-quiz-ask">
                {question.ask}
              </h3>
              {picked === null ? (
                <ul className="up-quiz-choices">
                  {question.choices.map((choice, index) => (
                    <li key={choice.text}>
                      <button
                        type="button"
                        className="up-quiz-choice"
                        onClick={() => {
                          setPicked(index);
                          if (choice.right === true) setScore((value) => value + 1);
                          react(choice.right === true);
                        }}
                      >
                        {choice.text}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Reply
                  answer={question.choices.find((choice) => choice.right === true)?.text ?? ""}
                  right={question.choices[picked]?.right === true}
                  text={question.choices[picked]?.reply ?? ""}
                  action={last ? words.finish : words.next}
                  onAction={() => go(step + 1)}
                />
              )}
            </>
          )}
        </div>
      </div>
      <Owl eyes={eyes} turn={turn} className="up-quiz-owl" />
    </section>
  );
}

/**
 * An answer, marked as a paper is: the right one with a star beside it, or ringed when it was missed. Then
 * what Eulen says to it, and the way on, ringed too. The control that gave the answer is gone: focus is here.
 */
function Reply({
  answer,
  right,
  text,
  action,
  onAction,
}: {
  answer: string;
  right: boolean;
  text: string;
  action: string;
  onAction: () => void;
}) {
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => said.current?.focus({ preventScroll: true }), []);
  return (
    <div className="up-quiz-reply">
      <p className="up-quiz-answer" data-right={right ? "" : undefined}>
        <span {...(right ? {} : penMark("ring", { delay: 250, scale: 1.4 }))}>{answer}</span>
        {right ? (
          <span
            className="up-quiz-star"
            aria-hidden="true"
            {...penMark("star", { delay: 250, scale: 1.6 })}
          />
        ) : null}
      </p>
      <p ref={said} tabIndex={-1} className="up-lead">
        {text}
      </p>
      <button type="button" className="up-quiz-on" onClick={onAction}>
        <span {...penMark("ring", { delay: 900, scale: 1.6 })}>{action}</span>
      </button>
    </div>
  );
}
