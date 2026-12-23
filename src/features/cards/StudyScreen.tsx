import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { Check, Undo2, X } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffectEvent,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink, LinkButton } from "../../components/button";
import { EulenCharacter } from "../../components/eulen-character";
import { Checkbox } from "../../components/checkbox";
import { Input } from "../../components/input";
import { Kbd } from "../../components/kbd";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { RollingNumber } from "../../components/rolling-number";
import { StateMessage } from "../../components/state-message";
import { ApiError, useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { logger } from "../../lib/log/log";
import { cue } from "../../lib/sound/sound";
import { useRouterAnchor } from "../chat/anchor";
import type { ReadingPosition } from "../courses/api";
import { useMe } from "../preferences/usePreferences";
import {
  type Attempt,
  type Card,
  checkAnswer,
  fetchAttempt,
  submitAttempt,
  submitReview,
} from "./api";
import { CardsI18n } from "./CardsI18n";
import { CardText } from "./CardText";
import { CardWhy } from "./CardWhy";
import { when } from "./format";
import { useGoOver } from "./goOver";
import { useKeys } from "./keys";
import type { MessageId } from "./messages";
import {
  attemptKey,
  refreshCards,
  useCards,
  useDue,
  useExamCards,
  useMissed,
  useSet,
  useStudySession,
} from "./queries";
import {
  answeredCount,
  current,
  isDone,
  type Outcome,
  outcomeOf,
  type SessionCard,
  sessionReducer,
  type SessionState,
  shuffled,
  startSession,
  submissions,
} from "./session";
import "./study.css";

/**
 * Studying (28-flashcards-architecture.md §8; 29-flashcards.md §4.4–§4.5, §5, §7, §8, §13): one card at
 * a time in a focused layer over the workspace, asking before it tells. A flashcard is revealed and
 * graded by the student; a quiz answer is checked by the backend at once, with the right answer. The
 * session is saved when its last card is answered, or, when the student leaves early, the part they
 * answered if they choose. Its end shows what the backend saved, never the client's own tally.
 */

const log = logger("cards");

type T = (id: MessageId, values?: Record<string, string | number>) => string;

function useT(): T {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/** How a session is saved: the whole of it, or (`partial`) only what was answered before leaving. */
type Save = (state: SessionState, partial: boolean) => Promise<Attempt[]>;

interface SessionProps {
  /** The layer's heading: the set's title, or "Due cards". */
  title: string;
  deck: readonly SessionCard[];
  save: Save;
  /** Where Leave and the end lead. */
  exit: { href: string; label: string };
  /** Starts a retake of the saved attempt's misses (a single set's session only). */
  retakeHref?: (attempt: Attempt) => string;
  /** What comes after it: a set's next review as the backend now reports it, or a page to read on from. */
  next?: ReactNode;
  /**
   * A review's answer to "How much time do you have today?" (46-courses.md §6): minutes, or null for no
   * limit. Absent where the question is not asked (a whole set, a retake).
   */
  budget?: number | null;
  /** The course the session was about, or null: a chat about its misses is about that course. */
  course: string | null;
  /** Not all of the cards are due yet, as before an exam: none is then called due. */
  notAllDue?: boolean;
}

/** The answers "How much time do you have today?" offers, in minutes, beside No limit. */
const TIME_CHOICES = [5, 10, 20] as const;
/** How often the time left is read again: its words change by the minute. */
const CLOCK_TICK_MS = 15_000;

// ---------- Shell: the focused layer ----------

function Layer({
  title,
  position,
  clock = null,
  onLeave,
  initialFocus,
  children,
  footer,
}: {
  title: string;
  position: string | null;
  /** The time left of what the student said they have, under the position. */
  clock?: string | null;
  onLeave: () => void;
  /** Where focus starts: the prompt or the score, never Leave, which Space or Enter would press. */
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const t = useT();
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onLeave();
      }}
    >
      <ModalContent
        size="full"
        backdrop="none"
        closeLabel={t("cards.study.leave")}
        className="eulen-study"
        {...(initialFocus === undefined ? {} : { initialFocus })}
      >
        <ModalHeader>
          <ModalTitle>
            <bdi>{title}</bdi>
          </ModalTitle>
          {position === null ? null : <p className="eulen-study-position">{position}</p>}
          {clock === null ? null : <p className="eulen-study-position">{clock}</p>}
        </ModalHeader>
        <ModalBody className="eulen-study-body">
          <div className="eulen-study-column">{children}</div>
        </ModalBody>
        {footer === undefined ? null : (
          <ModalFooter className="eulen-study-footer">
            <div className="eulen-study-column eulen-study-controls">{footer}</div>
          </ModalFooter>
        )}
      </ModalContent>
    </Modal>
  );
}

/** A layer that says something instead of asking (loading, nothing to study, a failure). */
function Notice({
  title,
  exit,
  initialFocus,
  children,
}: {
  title: string;
  exit: { href: string; label: string };
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <Layer
      title={title}
      position={null}
      onLeave={() => void navigate({ to: exit.href })}
      {...(initialFocus === undefined ? {} : { initialFocus })}
    >
      {children}
    </Layer>
  );
}

// ---------- Keyboard ----------

/** Whether a key press belongs to the focused control rather than to the session's shortcuts. */
function ownedByControl(target: EventTarget | null, code: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const typing = target.closest("input:not([type=checkbox]):not([type=radio]), textarea") !== null;
  if (typing) return code !== "Enter" && code !== "NumpadEnter";
  if (code === "Space") {
    return target.closest("button, a, [role=radio], [role=checkbox], input") !== null;
  }
  if (code === "Enter" || code === "NumpadEnter") {
    // A radio does nothing with Enter, so on a choice it checks the answer (F15).
    if (target.closest("[role=radio]") !== null) return false;
    return target.closest("button, a, [role=checkbox], input") !== null;
  }
  return false;
}

/** The digit a key stands for, by physical key (F15): the same in either keyboard language. */
function digitOf(code: string): number | null {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return match === null ? null : Number(match[1]);
}

// ---------- One session ----------

function Session({
  title,
  deck: given,
  save,
  exit,
  retakeHref,
  next,
  budget,
  course,
  notAllDue = false,
}: SessionProps) {
  const goOver = useGoOver();
  const t = useT();
  const navigate = useNavigate();
  const client = useApiClient();
  const queryClient = useQueryClient();
  // The deck is fixed when the session starts: a refetch beneath it never changes a session under way.
  const intl = useIntl();
  const [state, dispatch] = useReducer(sessionReducer, given, startSession);
  const deck = state.cards;
  const [saving, setSaving] = useState<"idle" | "saving" | "failed">("idle");
  const [saved, setSaved] = useState<Attempt[] | null>(null);
  const [discarded, setDiscarded] = useState(false);
  const [said, setSaid] = useState(() =>
    t("cards.study.positionSaid", { position: 1, total: given.length }),
  );
  // Each new card mounts its prompt anew (keyed by card): the prompt takes focus, so a screen reader
  // reads it and the shortcuts reach the layer.
  const promptRef = useRef<HTMLHeadingElement | null>(null);
  const scoreRef = useRef<HTMLHeadingElement | null>(null);
  const focusPrompt = useCallback((node: HTMLHeadingElement | null) => {
    promptRef.current = node;
    if (node !== null) requestAnimationFrame(() => node.focus());
  }, []);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const checkAbort = useRef<AbortController | null>(null);

  // The time the student said they have runs from the first card; when it is up, the next card waits
  // for their choice: finish here, or keep going (and the clock is put away).
  const budgetMs = budget === undefined || budget === null ? null : budget * 60_000;
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [kept, setKept] = useState(false);
  const [stopped, setStopped] = useState(false);
  const timed = budgetMs !== null && !kept;
  useEffect(() => {
    if (!timed) return undefined;
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, [timed]);
  const offerRef = useRef<HTMLHeadingElement>(null);
  // Looking back at the card before this one: only to read, since its answer is already given.
  const [looking, setLooking] = useState(false);
  const lookRef = useRef<HTMLHeadingElement>(null);

  const entry = current(state);
  const done = isDone(state) || stopped;
  const unsaved = saved === null && !discarded && answeredCount(state) > 0;

  // Leaving with answers not yet saved, by any way out (Esc, Leave, Back, a link, closing the tab),
  // asks first (§8.4, §8.5): the router's blocker holds the navigation until the student chooses.
  const unsavedRef = useRef(false);
  useEffect(() => {
    unsavedRef.current = unsaved;
  }, [unsaved]);
  const blocker = useBlocker({
    shouldBlockFn: () => unsavedRef.current,
    enableBeforeUnload: () => unsavedRef.current,
    withResolver: true,
  });
  const leaving = blocker.status === "blocked";

  useEffect(() => () => checkAbort.current?.abort(), []);

  const runSave = async (at: SessionState, partial: boolean): Promise<boolean> => {
    setSaving("saving");
    try {
      const attempts = await save(at, partial);
      setSaved(attempts);
      setSaving("idle");
      cue("success");
      void refreshCards(queryClient);
      return true;
    } catch (error) {
      log.warn("A study session could not be saved: {error}", { error });
      setSaving("failed");
      cue("error");
      return false;
    }
  };

  /**
   * Moves past an answered card. The next card is announced; past the last one, the session saves
   * itself (a failure waits for Try again).
   */
  const advance = (actions: Parameters<typeof sessionReducer>[1][]) => {
    let after = state;
    for (const action of actions) {
      after = sessionReducer(after, action);
      dispatch(action);
    }
    if (isDone(after)) {
      setEndedAt(Date.now());
      void runSave(after, false);
      return;
    }
    if (budgetMs !== null && !kept && Date.now() - startedAt >= budgetMs) {
      setTimeUp(true);
      cue("open", { emphasis: "subtle" });
      requestAnimationFrame(() => offerRef.current?.focus());
      return;
    }
    setSaid(t("cards.study.positionSaid", { position: after.index + 1, total: deck.length }));
  };

  const check = async () => {
    if (entry === null || state.phase !== "asking") return;
    if (state.draft.trim() === "") {
      setSaid(t("cards.study.needAnswer"));
      return;
    }
    dispatch({ type: "checking" });
    checkAbort.current?.abort();
    const controller = new AbortController();
    checkAbort.current = controller;
    try {
      const result = await checkAnswer(
        client,
        entry.setId,
        entry.card.id,
        state.draft,
        controller.signal,
      );
      dispatch({ type: "checked", result });
      cue(result.correct ? "success" : "warning", { emphasis: "subtle" });
      setSaid(
        result.correct
          ? t("cards.study.saidRight")
          : t("cards.study.saidWrong", { answer: result.expected }),
      );
      requestAnimationFrame(() => feedbackRef.current?.focus());
    } catch (error) {
      if (controller.signal.aborted) return;
      log.warn("An answer could not be checked: {error}", { error });
      dispatch({ type: "checkFailed" });
      cue("error");
    }
  };

  const reveal = () => {
    if (entry === null || entry.card.kind !== "flashcard" || state.revealed) return;
    dispatch({ type: "reveal" });
    cue("open", { emphasis: "subtle" });
    requestAnimationFrame(() => answerRef.current?.focus());
  };

  const grade = (correct: boolean) => {
    if (entry === null || !state.revealed || state.phase !== "asking") return;
    advance([{ type: "grade", correct }, { type: "next" }]);
  };

  const goNext = () => {
    if (state.phase === "answered") advance([{ type: "next" }]);
  };

  const leave = () => void navigate({ to: exit.href });

  const finishHere = () => {
    setStopped(true);
    setEndedAt(Date.now());
    void runSave(state, true);
  };

  const keepGoing = () => {
    setKept(true);
    setTimeUp(false);
    setSaid(t("cards.study.positionSaid", { position: state.index + 1, total: deck.length }));
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (entry === null || leaving || timeUp || looking || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // A held key must not check an answer and then skip past its feedback.
    if (event.repeat) return;
    const { code } = event;
    if (ownedByControl(event.target, code)) return;
    const card = entry.card;
    const digit = digitOf(code);
    const enter = code === "Enter" || code === "NumpadEnter";
    if (card.kind === "flashcard") {
      if (!state.revealed && (code === "Space" || enter)) reveal();
      else if (state.revealed && digit === 1) grade(false);
      else if (state.revealed && digit === 2) grade(true);
      else return;
    } else if (state.phase === "answered") {
      if (enter) goNext();
      else return;
    } else if (state.phase === "asking") {
      const choices = card.choices ?? [];
      if (card.kind === "multiple_choice" && digit !== null && digit <= choices.length) {
        dispatch({ type: "draft", value: choices[digit - 1] ?? "" });
        cue("select", { emphasis: "subtle" });
      } else if (enter) {
        void check();
      } else return;
    } else return;
    event.preventDefault();
  });
  // On the document, at capture: the layer is modal (all else is inert), so every key is the
  // session's to consider, wherever focus is, and before a choice's radio keeps it to itself.
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener("keydown", listen, true);
    return () => document.removeEventListener("keydown", listen, true);
  }, []);

  const dialog = (
    <LeaveDialog
      open={leaving}
      count={answeredCount(state)}
      onStay={() => blocker.reset?.()}
      onDiscard={() => {
        unsavedRef.current = false;
        setDiscarded(true);
        blocker.proceed?.();
      }}
      onSave={async () => {
        // Every card answered (a final save that failed) saves the whole session; else the part.
        const ok = await runSave(state, !done);
        if (ok) {
          unsavedRef.current = false;
          blocker.proceed?.();
        }
        return ok;
      }}
      failed={saving === "failed"}
      saving={saving === "saving"}
    />
  );

  if (done) {
    return (
      <>
        <Layer title={title} position={null} onLeave={leave} initialFocus={scoreRef}>
          {saved === null ? (
            <Saving
              failed={saving === "failed"}
              onRetry={() => void runSave(state, !isDone(state))}
            />
          ) : (
            <Summary
              headingRef={scoreRef}
              outcome={outcomeOf(saved, deck)}
              exit={exit}
              retake={
                retakeHref !== undefined && saved.length === 1 && saved[0] !== undefined
                  ? retakeHref(saved[0])
                  : null
              }
              next={next}
              onGoOver={() => goOver(title, outcomeOf(saved, deck).missed, course)}
              spent={
                budget === undefined ? null : (
                  <p className="eulen-study-next">
                    {t("cards.summary.spent", {
                      count: answeredCount(state),
                      minutes: Math.round(((endedAt ?? now) - startedAt) / 60_000),
                    })}
                  </p>
                )
              }
            />
          )}
        </Layer>
        {dialog}
      </>
    );
  }

  if (entry === null) return null;

  if (timeUp) {
    return (
      <>
        <Layer
          title={title}
          position={null}
          onLeave={leave}
          initialFocus={offerRef}
          footer={
            <div className="eulen-study-grades">
              <Button variant="outline" size="lg" onClick={keepGoing}>
                {t("cards.time.keepGoing")}
              </Button>
              <Button variant="primary" size="lg" onClick={finishHere}>
                {t("cards.time.finish")}
              </Button>
            </div>
          }
        >
          <section className="eulen-study-summary">
            <h2 className="eulen-study-score" ref={offerRef} tabIndex={-1}>
              {t("cards.time.up.title")}
            </h2>
            <p>
              {t(notAllDue ? "cards.time.up.body.exam" : "cards.time.up.body", {
                done: answeredCount(state),
                left: deck.length - state.index,
              })}
            </p>
          </section>
        </Layer>
        {dialog}
      </>
    );
  }

  const before = state.cards[state.index - 1]?.card;
  if (looking && before !== undefined) {
    return (
      <>
        <Layer
          title={title}
          position={t("cards.study.previousTitle")}
          onLeave={leave}
          initialFocus={lookRef}
          footer={
            <Button variant="primary" size="lg" onClick={() => setLooking(false)}>
              {t("cards.study.resume")}
            </Button>
          }
        >
          <article className="eulen-study-card" key="previous">
            <h3 className="eulen-visually-hidden" ref={lookRef} tabIndex={-1}>
              {t("cards.study.previousTitle")}
            </h3>
            <CardText text={before.prompt} className="eulen-study-prompt" />
            <div className="eulen-study-answer">
              <CardText text={before.answer} />
              <CardWhy card={before} newTab />
            </div>
          </article>
        </Layer>
        {dialog}
      </>
    );
  }

  const card = entry.card;
  const verdict = state.verdicts[card.id];
  const position = t("cards.study.position", { position: state.index + 1, total: deck.length });
  const answered = state.phase === "answered";
  const left = budgetMs === null ? 0 : budgetMs - (now - startedAt);
  const clock = !timed
    ? null
    : left <= 0
      ? t("cards.time.last")
      : t("cards.time.left", { minutes: Math.ceil(left / 60_000) });

  let controls: ReactNode;
  if (card.kind === "flashcard") {
    controls = state.revealed ? (
      <div className="eulen-study-grades">
        <Button variant="outline" size="lg" aria-keyshortcuts="1" onClick={() => grade(false)}>
          {t("cards.study.missed")}
          <Kbd>{intl.formatNumber(1)}</Kbd>
        </Button>
        <Button variant="primary" size="lg" aria-keyshortcuts="2" onClick={() => grade(true)}>
          {t("cards.study.got")}
          <Kbd>{intl.formatNumber(2)}</Kbd>
        </Button>
      </div>
    ) : (
      <Button variant="primary" size="lg" aria-keyshortcuts="Space" onClick={reveal}>
        {t("cards.study.show")}
        <Kbd>{t("cards.key.space")}</Kbd>
      </Button>
    );
  } else if (answered) {
    controls = (
      <div className="eulen-study-grades">
        {card.kind === "short_answer" && verdict !== undefined && !verdict.correct ? (
          <Button variant="outline" size="lg" onClick={() => dispatch({ type: "override" })}>
            {t("cards.study.override")}
          </Button>
        ) : null}
        <Button variant="primary" size="lg" aria-keyshortcuts="Enter" onClick={goNext}>
          {state.index + 1 === deck.length ? t("cards.study.finish") : t("cards.study.next")}
          <Kbd>{t("cards.key.enter")}</Kbd>
        </Button>
      </div>
    );
  } else {
    controls = (
      <div className="eulen-study-grades">
        <Checkbox
          label={t("cards.study.guessing")}
          checked={state.guessing}
          disabled={state.phase === "checking"}
          onCheckedChange={(value) => dispatch({ type: "guessing", value })}
        />
        <Button
          variant="primary"
          size="lg"
          aria-keyshortcuts="Enter"
          loading={state.phase === "checking"}
          loadingLabel={t("cards.study.checking")}
          onClick={() => void check()}
        >
          {t("cards.study.check")}
          <Kbd>{t("cards.key.enter")}</Kbd>
        </Button>
      </div>
    );
  }

  return (
    <>
      <Layer
        title={title}
        position={position}
        clock={clock}
        onLeave={leave}
        initialFocus={promptRef}
        footer={controls}
      >
        <article className="eulen-study-card" key={card.id} data-kind={card.kind}>
          <h3 className="eulen-visually-hidden" ref={focusPrompt} tabIndex={-1}>
            {t("cards.study.prompt")}
          </h3>
          <CardText text={card.prompt} className="eulen-study-prompt" />
          {card.kind === "flashcard" ? (
            state.revealed ? (
              <div className="eulen-study-answer" ref={answerRef} tabIndex={-1}>
                <CardText text={card.answer} />
                <LastTime before={entry.before} t={t} />
                <CardWhy card={card} newTab />
              </div>
            ) : null
          ) : card.kind === "multiple_choice" ? (
            <Choices card={card} state={state} dispatch={dispatch} t={t} />
          ) : (
            <ShortAnswer card={card} state={state} dispatch={dispatch} t={t} />
          )}
          {state.checkFailed ? (
            <p className="eulen-study-error" role="alert">
              {t("cards.study.checkFailed")}
              <LinkButton onClick={() => void check()}>{t("cards.tryAgain")}</LinkButton>
            </p>
          ) : null}
          {verdict !== undefined && card.kind !== "flashcard" ? (
            <div className="eulen-study-feedback" ref={feedbackRef} tabIndex={-1}>
              <Verdict correct={verdict.correct} overridden={verdict.overridden} t={t} />
              <LastTime before={entry.before} t={t} />
              <CardWhy card={card} newTab />
            </div>
          ) : null}
        </article>
        {before === undefined ? null : (
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<Undo2 strokeWidth={2} className="eulen-icon-directional" />}
            // A check under way answers this card, and takes focus when it does.
            disabled={state.phase === "checking"}
            onClick={() => {
              setLooking(true);
              requestAnimationFrame(() => lookRef.current?.focus());
            }}
          >
            {t("cards.study.previous")}
          </Button>
        )}
        <output className="eulen-visually-hidden" aria-live="polite">
          {said}
        </output>
      </Layer>
      {dialog}
    </>
  );
}

/**
 * What the student answered the last time, and how often they have missed the card. Only once it is
 * answered again: before that, a wrong answer shown is one option ruled out.
 */
function LastTime({ before, t }: { before: SessionCard["before"]; t: T }) {
  if (before === undefined) return null;
  const { answer, timesMissed } = before;
  if (answer === null && timesMissed < 2) return null;
  return (
    <p className="eulen-cards-muted">
      {[
        answer === null ? null : t("cards.study.lastTime", { answer: isolate(answer) }),
        timesMissed < 2 ? null : t("cards.study.timesMissed", { count: timesMissed }),
      ]
        .filter((part) => part !== null)
        .join(" ")}
    </p>
  );
}

function Verdict({ correct, overridden, t }: { correct: boolean; overridden: boolean; t: T }) {
  return (
    <p className="eulen-study-verdict" data-correct={correct ? "" : undefined}>
      {correct ? (
        <Check strokeWidth={2.5} aria-hidden="true" className="eulen-study-mark" />
      ) : (
        <X strokeWidth={2.5} aria-hidden="true" className="eulen-study-mark" />
      )}
      {overridden
        ? t("cards.study.overridden")
        : correct
          ? t("cards.study.right")
          : t("cards.study.notQuite")}
    </p>
  );
}

interface CardPartProps {
  card: Card;
  state: SessionState;
  dispatch: (action: Parameters<typeof sessionReducer>[1]) => void;
  t: T;
}

/** A multiple-choice card's options, numbered for 1–9; after Check, the right one and the student's marked. */
function Choices({ card, state, dispatch, t }: CardPartProps) {
  const intl = useIntl();
  const verdict = state.verdicts[card.id];
  const choices = card.choices ?? [];
  const answered = state.phase === "answered";
  return (
    <RadioGroup
      aria-label={t("cards.study.choices")}
      variant="cards"
      className="eulen-study-choices"
      value={state.draft === "" ? null : state.draft}
      readOnly={state.phase !== "asking"}
      onValueChange={(value) => dispatch({ type: "draft", value })}
    >
      {choices.map((choice, index) => {
        const mine = answered && verdict?.answer === choice;
        const right = answered && verdict?.expected === choice;
        return (
          <Radio
            key={choice}
            value={choice}
            className="eulen-study-choice"
            label={
              <span className="eulen-study-choice-label">
                <Kbd>{intl.formatNumber(index + 1)}</Kbd>
                {/* Plain words in its own direction: a label holds nothing interactive (F18). */}
                <bdi className="eulen-study-choice-text">{choice}</bdi>
                {right ? (
                  <span className="eulen-study-choice-note" data-correct="">
                    <Check strokeWidth={2.5} aria-hidden="true" className="eulen-study-mark" />
                    {t("cards.study.rightAnswer")}
                  </span>
                ) : mine ? (
                  <span className="eulen-study-choice-note">
                    <X strokeWidth={2.5} aria-hidden="true" className="eulen-study-mark" />
                    {t("cards.study.yourAnswer")}
                  </span>
                ) : null}
              </span>
            }
          />
        );
      })}
    </RadioGroup>
  );
}

/** A short-answer card: the student's own words, then, if they don't match, both side by side. */
function ShortAnswer({ card, state, dispatch, t }: CardPartProps) {
  const verdict = state.verdicts[card.id];
  if (verdict !== undefined) {
    return (
      <dl className="eulen-study-compare">
        <div>
          <dt>{t("cards.study.yourAnswer")}</dt>
          <dd dir="auto">{verdict.answer}</dd>
        </div>
        {verdict.correct && !verdict.overridden ? null : (
          <div>
            <dt>{t("cards.study.expected")}</dt>
            <dd>
              <CardText text={verdict.expected ?? card.answer} />
            </dd>
          </div>
        )}
      </dl>
    );
  }
  return (
    <Input
      className="eulen-study-input"
      label={t("cards.study.yourAnswer")}
      value={state.draft}
      dir="auto"
      autoComplete="off"
      spellCheck={false}
      readOnly={state.phase === "checking"}
      onValueChange={(value) => dispatch({ type: "draft", value })}
    />
  );
}

function Saving({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const t = useT();
  if (!failed) {
    return <output className="eulen-study-saving">{t("cards.save.saving")}</output>;
  }
  return (
    <StateMessage
      tone="failure"
      title={t("cards.save.failed")}
      headingLevel={2}
      action={
        <Button variant="outline" onClick={onRetry}>
          {t("cards.tryAgain")}
        </Button>
      }
    />
  );
}

/** The session's end (§4.5): what the backend saved, the misses with their answers, the guesses, what's next. */
function Summary({
  headingRef,
  outcome,
  exit,
  retake,
  next,
  spent,
  onGoOver,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  outcome: Outcome;
  exit: { href: string; label: string };
  retake: string | null;
  next: ReactNode;
  /** A review's cards and the time they took, stated as they were. */
  spent: ReactNode;
  /** Takes the misses to a new chat. */
  onGoOver: () => void;
}) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const headingId = useId();
  // The score takes focus when the summary replaces the saving notice in the same layer.
  useEffect(() => headingRef.current?.focus(), [headingRef]);
  const missed = outcome.missed.length;
  const formatter = useMemo(() => new Intl.NumberFormat(intl.locale), [intl.locale]);
  return (
    <section className="eulen-study-summary" aria-labelledby={headingId}>
      <p className="eulen-study-saved">
        {/* The session is saved: Eulen's character, content, beside the words (17-character.md §9). */}
        <EulenCharacter state="completed" size="inline" />
        {t("cards.summary.saved")}
      </p>
      <h2 className="eulen-study-score" id={headingId} ref={headingRef} tabIndex={-1}>
        <span className="eulen-visually-hidden">
          {t("cards.summary.score", { score: outcome.score, total: outcome.total })}
        </span>
        <span aria-hidden="true">
          <RollingNumber value={outcome.score} formatter={formatter} />
          <span className="eulen-study-total">
            {t("cards.summary.outOf", { total: outcome.total })}
          </span>
        </span>
      </h2>
      {missed > 0 ? (
        <section className="eulen-study-section">
          <h3 className="eulen-study-label">{t("cards.summary.missed")}</h3>
          <ul className="eulen-study-missed">
            {outcome.missed.map(({ card }) => (
              <li key={card.id}>
                <CardText text={card.prompt} />
                <div className="eulen-study-missed-answer">
                  <span className="eulen-study-label">{t("cards.set.answer")}</span>
                  <CardText text={card.answer} />
                </div>
                <CardWhy card={card} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {outcome.guessed > 0 || outcome.sureWrong > 0 ? (
        <section className="eulen-study-section">
          <h3 className="eulen-study-label">{t("cards.summary.guesses")}</h3>
          {outcome.guessed > 0 ? (
            <p>
              {t("cards.summary.guessed", {
                guessed: outcome.guessed,
                right: outcome.guessedRight,
              })}
            </p>
          ) : null}
          {outcome.sureWrong > 0 ? (
            <p>{t("cards.summary.sureWrong", { count: outcome.sureWrong })}</p>
          ) : null}
        </section>
      ) : null}
      {spent}
      {next}
      <div className="eulen-study-end">
        {retake !== null && missed > 0 ? (
          <ButtonLink href={retake} render={renderLink} variant="primary">
            {t("cards.summary.retake", { count: missed })}
          </ButtonLink>
        ) : null}
        {missed > 0 ? (
          <Button variant="outline" onClick={onGoOver}>
            {t("cards.goOver.action")}
          </Button>
        ) : null}
        <ButtonLink
          href={exit.href}
          render={renderLink}
          variant={retake !== null && missed > 0 ? "outline" : "primary"}
        >
          {exit.label}
        </ButtonLink>
      </div>
    </section>
  );
}

/** Leaving with answers not yet saved (§8.4): save them, leave without, or stay. */
function LeaveDialog({
  open,
  count,
  saving,
  failed,
  onStay,
  onDiscard,
  onSave,
}: {
  open: boolean;
  count: number;
  saving: boolean;
  failed: boolean;
  onStay: () => void;
  onDiscard: () => void;
  onSave: () => Promise<boolean>;
}) {
  const t = useT();
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onStay();
      }}
    >
      <ModalContent size="sm" showClose={false}>
        <ModalHeader>
          <ModalTitle>{t("cards.leave.title", { count })}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <ModalDescription>{t("cards.leave.body")}</ModalDescription>
          {failed ? (
            <p className="eulen-study-error" role="alert">
              {t("cards.save.failed")}
            </p>
          ) : null}
        </ModalBody>
        <ModalFooter className="eulen-study-leave">
          <Button variant="ghost" onClick={onStay} disabled={saving}>
            {t("cards.leave.stay")}
          </Button>
          <Button variant="outline" onClick={onDiscard} disabled={saving}>
            {t("cards.leave.discard")}
          </Button>
          <Button
            variant="primary"
            loading={saving}
            loadingLabel={t("cards.save.saving")}
            onClick={() => void onSave()}
          >
            {t("cards.leave.save")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

// ---------- One set ----------

export type StudyScope = "all" | "due" | "retake";

/** The set's next review after a save, from the set as the backend now reports it. */
function NextReview({ setId }: { setId: string }) {
  const t = useT();
  const intl = useIntl();
  const query = useSet(setId);
  const set = query.data;
  // The moment the summary opened: what "next review" is measured from.
  const [now] = useState(() => Date.now());
  // Only the set as read after the save: the copy from before it would describe the old schedule.
  const timeZone = useMe().data?.timezone ?? undefined;
  if (query.isFetching || set === undefined) return null;
  if (set.due_count > 0) return <p className="eulen-study-next">{t("cards.summary.dueNow")}</p>;
  if (set.next_due_at === null) return null;
  return (
    <p className="eulen-study-next">
      {t("cards.summary.next", { when: when(intl, set.next_due_at, now, timeZone) })}
    </p>
  );
}

function SetStudy({
  setId,
  scope,
  attempt,
}: {
  setId: string;
  scope: StudyScope;
  attempt: string | null;
}) {
  const t = useT();
  const client = useApiClient();
  const set = useSet(setId);
  const cards = useCards(setId, scope === "due");
  const retaking = scope === "retake" && attempt !== null;
  const past = useQuery({
    queryKey: attemptKey(setId, attempt ?? ""),
    queryFn: ({ signal }) => fetchAttempt(client, setId, attempt ?? "", signal),
    enabled: retaking,
    staleTime: Infinity,
  });
  const keyFor = useKeys();

  const setHref = `/cards/${setId}`;
  const exit = { href: setHref, label: t("cards.summary.backSet") };
  const title = set.data?.title ?? "";

  // A failed refetch under a session leaves it alone: only a first load that failed is a failure.
  const failure =
    (set.data === undefined ? set.error : null) ??
    (cards.data === undefined ? cards.error : null) ??
    (retaking && past.data === undefined ? past.error : null);
  if (failure !== null) {
    const missing = failure instanceof ApiError && failure.code === "not_found";
    return (
      <Notice title={title} exit={{ href: "/cards", label: t("cards.set.missing.back") }}>
        <StateMessage
          tone={missing ? "unavailable" : "failure"}
          title={missing ? t("cards.set.missing.title") : t("cards.study.failed.title")}
          reference={failure instanceof ApiError ? failure.correlationId : null}
          headingLevel={2}
        />
      </Notice>
    );
  }
  if (set.data === undefined || cards.data === undefined || (retaking && past.data === undefined)) {
    return <Loading title={title} exit={exit} />;
  }
  let chosen: Card[] = cards.data;
  if (retaking && past.data !== undefined) {
    const missed = new Set(past.data.results.filter((r) => !r.correct).map((r) => r.card_id));
    chosen = cards.data.filter((card) => missed.has(card.id));
  }
  const empty =
    scope === "due"
      ? { title: t("cards.study.nothingDue.title"), body: t("cards.study.nothingDue.body") }
      : { title: t("cards.study.noMissed.title"), body: t("cards.study.noMissed.body") };

  const save: Save = async (state, partial) => {
    const results = submissions(state).get(setId) ?? [];
    let body: Parameters<typeof submitAttempt>[2];
    if (scope === "all" && !partial) body = { results };
    else if (scope === "retake" && attempt !== null && !partial)
      body = { results, retake_of: attempt };
    else body = { results, scope: "cards" };
    return [await submitAttempt(client, setId, body, keyFor(body))];
  };

  const setTitle = set.data.title;
  return (
    <Start
      entries={chosen.map((card) => ({ card, setId }))}
      shuffle={scope !== "due"}
      empty={
        <Notice title={setTitle} exit={exit}>
          <EmptyNotice title={empty.title} body={empty.body} href={`${setHref}/study`} />
        </Notice>
      }
    >
      {(deck) => {
        const session = (budget?: number | null) => (
          <Session
            title={setTitle}
            deck={deck}
            save={save}
            exit={exit}
            retakeHref={(saved) => `${setHref}/study?scope=retake&attempt=${saved.id}`}
            next={<NextReview setId={setId} />}
            course={set.data.course_id}
            {...(budget === undefined ? {} : { budget })}
          />
        );
        // Reviewing what is due asks how much time there is; studying the whole set or a retake does not.
        return scope === "due" ? (
          <Timed title={setTitle} exit={exit} due={deck.length}>
            {(budget) => session(budget)}
          </Timed>
        ) : (
          session()
        );
      }}
    </Start>
  );
}

/**
 * "How much time do you have today?" before a review (46-courses.md §6): one tap starts it. The answer
 * only guides the session (the time left shows, and when it is up Eulen offers to finish there); the
 * cards stay in the backend's order.
 */
function Timed({
  title,
  exit,
  due,
  body = "cards.time.body",
  children,
}: {
  title: string;
  exit: { href: string; label: string };
  due: number;
  /** What the cards are, by how many there are. */
  body?: MessageId;
  children: (budget: number | null) => ReactNode;
}) {
  const t = useT();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const [budget, setBudget] = useState<number | null | undefined>(undefined);
  if (budget !== undefined) return children(budget);
  return (
    <Notice title={title} exit={exit} initialFocus={headingRef}>
      <section className="eulen-study-summary" aria-labelledby={headingId}>
        <h2 className="eulen-study-score" id={headingId} ref={headingRef} tabIndex={-1}>
          {t("cards.time.title")}
        </h2>
        <p>{t(body, { count: due })}</p>
        <div className="eulen-study-time">
          {TIME_CHOICES.map((minutes) => (
            <Button key={minutes} variant="outline" size="lg" onClick={() => setBudget(minutes)}>
              {t("cards.time.minutes", { minutes })}
            </Button>
          ))}
          <Button variant="outline" size="lg" onClick={() => setBudget(null)}>
            {t("cards.time.open")}
          </Button>
        </div>
      </section>
    </Notice>
  );
}

/**
 * Fixes a session's cards the first time they have all arrived (shuffled once, where the order is
 * presentation, §8.1): a refetch beneath a session never reshuffles or empties it.
 */
function Start({
  entries,
  shuffle,
  empty,
  children,
}: {
  entries: SessionCard[];
  shuffle: boolean;
  empty: ReactNode;
  children: (deck: SessionCard[]) => ReactNode;
}) {
  const [deck] = useState(() => (shuffle ? shuffled(entries) : entries));
  return deck.length === 0 ? empty : children(deck);
}

function Loading({ title, exit }: { title: string; exit: { href: string; label: string } }) {
  const t = useT();
  return (
    <Notice title={title} exit={exit}>
      <output className="eulen-visually-hidden">{t("cards.study.loading")}</output>
      <Placeholder variant="lines" count={4} />
    </Notice>
  );
}

/** A session with no cards to study: Eulen at rest, as across every set's due cards (17-character.md §9). */
function EmptyNotice({ title, body, href }: { title: string; body: string; href: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <StateMessage
      tone="empty"
      character="sleeping"
      title={title}
      description={body}
      headingLevel={2}
      action={
        <ButtonLink href={href} render={renderLink} variant="outline">
          {t("cards.set.studyAll")}
        </ButtonLink>
      }
    />
  );
}

/** `/cards/$setId/study`: a session over one set — all of it, its due cards, or one session's misses. */
export function SetStudyScreen(props: {
  setId: string;
  scope: StudyScope;
  attempt: string | null;
}) {
  return (
    <CardsI18n>
      {/* A new address is a new session: its own deck, answers and key. */}
      <SetStudy key={`${props.setId}:${props.scope}:${props.attempt ?? ""}`} {...props} />
    </CardsI18n>
  );
}

// ---------- Across sets ----------

/** The cards a review across sets goes through, and what it says of itself. */
type ReviewKind = "due" | "exam" | "missed" | "session";

const REVIEW_WORDS: Record<ReviewKind, { title: MessageId; none: MessageId; noneBody: MessageId }> =
  {
    due: {
      title: "cards.study.dueTitle",
      none: "cards.study.nothingDueAll.title",
      noneBody: "cards.study.nothingDueAll.body",
    },
    exam: {
      title: "cards.study.examTitle",
      none: "cards.study.nothingExam.title",
      noneBody: "cards.study.nothingExam.body",
    },
    missed: {
      title: "cards.study.missedTitle",
      none: "cards.study.nothingMissed.title",
      noneBody: "cards.study.nothingMissed.body",
    },
    session: {
      title: "cards.session.title",
      none: "cards.session.nothing.title",
      noneBody: "cards.session.nothing.body",
    },
  };

/** The time question's words for each review that asks it. */
const TIME_WORDS: Record<Exclude<ReviewKind, "missed">, MessageId> = {
  due: "cards.time.body",
  exam: "cards.time.body.exam",
  session: "cards.time.body.session",
};

/** Where the student was reading, to go on once a study session's cards are done. */
function ReadOn({ place }: { place: ReadingPosition }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <div className="eulen-study-read">
      <p>{t("cards.session.reading", { title: isolate(place.title), page: place.page })}</p>
      <ButtonLink
        href={`/read/library/${place.item_id}?page=${place.page}`}
        render={renderLink}
        variant="outline"
      >
        {t("cards.session.read")}
      </ButtonLink>
    </div>
  );
}

function DueReview({
  course,
  exam,
  missed,
  session,
}: {
  course: string | null;
  exam: string | null;
  missed: boolean;
  session: boolean;
}) {
  const t = useT();
  const client = useApiClient();
  const kind: ReviewKind = session ? "session" : missed ? "missed" : exam === null ? "due" : "exam";
  const words = REVIEW_WORDS[kind];
  const dueNow = useDue(course, kind === "due");
  const beforeExam = useExamCards(kind === "exam" ? exam : null);
  const lastMissed = useMissed(course, kind === "missed");
  const allNow = useStudySession(kind === "session");
  const due = { due: dueNow, exam: beforeExam, missed: lastMissed, session: allNow }[kind];
  const keyFor = useKeys();
  const exit =
    course === null
      ? { href: "/cards", label: t("cards.summary.backAll") }
      : { href: `/courses/${course}`, label: t("cards.summary.backCourse") };
  const title = t(words.title);

  if (due.data === undefined && due.isError) {
    return (
      <Notice title={title} exit={exit}>
        <StateMessage
          tone="failure"
          title={t("cards.study.failed.title")}
          reference={due.error instanceof ApiError ? due.error.correlationId : null}
          headingLevel={2}
          action={
            <Button variant="outline" onClick={() => void due.refetch()}>
              {t("cards.tryAgain")}
            </Button>
          }
        />
      </Notice>
    );
  }
  if (due.data === undefined) return <Loading title={title} exit={exit} />;

  const reading = (kind === "session" ? allNow.data?.reading : null) ?? null;
  const readOn = reading === null ? null : <ReadOn place={reading} />;

  const save: Save = (state) => {
    const results = [...submissions(state).values()].flat();
    return submitReview(client, results, keyFor(results));
  };

  return (
    <Start
      // The backend's interleaved order, kept (F9).
      entries={
        kind === "missed" && lastMissed.data !== undefined
          ? lastMissed.data.cards.map((entry) => ({
              card: entry.card,
              setId: entry.card_set_id,
              before: { answer: entry.last_answer, timesMissed: entry.times_missed },
            }))
          : due.data.cards.map((entry) => ({ card: entry.card, setId: entry.card_set_id }))
      }
      shuffle={false}
      empty={
        <Notice title={title} exit={exit}>
          <StateMessage
            tone="empty"
            character="sleeping"
            title={t(words.none)}
            description={t(words.noneBody)}
            headingLevel={2}
          />
          {readOn}
        </Notice>
      }
    >
      {(deck) =>
        // Going over what was missed is a short, chosen thing: the time question is for a queue that
        // builds up on its own.
        kind === "missed" ? (
          <Session title={title} deck={deck} save={save} exit={exit} course={course} />
        ) : (
          <Timed title={title} exit={exit} due={deck.length} body={TIME_WORDS[kind]}>
            {(budget) => (
              <Session
                title={title}
                deck={deck}
                save={save}
                exit={exit}
                budget={budget}
                course={course}
                next={readOn}
                notAllDue={kind !== "due"}
              />
            )}
          </Timed>
        )
      }
    </Start>
  );
}

/**
 * `/cards/review`: every due card across the student's sets, interleaved (F9); with `?course=`, those of
 * the sets filed under that course (46-courses.md §4.3), and with `&exam=` the ones to go through before
 * that exam (§4.5). `?missed=true` is over the cards last answered wrong, across every set or the
 * course's (29-flashcards.md §4.9). `?session=true` is all of these in one session: the nearest exams'
 * cards, what is due, what was missed, then the page to read on from (46-courses.md §6).
 */
export function DueReviewScreen({
  course,
  exam = null,
  missed = false,
  session = false,
}: {
  course: string | null;
  exam?: string | null;
  missed?: boolean;
  session?: boolean;
}) {
  return (
    <CardsI18n>
      <DueReview
        key={`${exam ?? course ?? ""}:${missed}:${session}`}
        course={course}
        exam={exam}
        missed={missed}
        session={session}
      />
    </CardsI18n>
  );
}
