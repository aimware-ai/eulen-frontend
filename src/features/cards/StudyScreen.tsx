import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink, LinkButton } from "../../components/button";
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
import { logger } from "../../lib/log/log";
import { cue } from "../../lib/sound/sound";
import { useRouterAnchor } from "../chat/anchor";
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
import { when } from "./format";
import type { MessageId } from "./messages";
import { attemptKey, refreshCards, useCards, useDue, useSet } from "./queries";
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
  /** The set's next review, as the backend reports it after the save (a single set's session only). */
  next?: ReactNode;
}

// ---------- Shell: the focused layer ----------

function Layer({
  title,
  label,
  position,
  onLeave,
  onKeyDown,
  children,
  footer,
}: {
  title: string;
  label: string;
  position: string | null;
  onLeave: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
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
        aria-label={label}
        onKeyDown={onKeyDown}
      >
        <ModalHeader>
          <ModalTitle>
            <bdi>{title}</bdi>
          </ModalTitle>
          {position === null ? null : <p className="eulen-study-position">{position}</p>}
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
  children,
}: {
  title: string;
  exit: { href: string; label: string };
  children: ReactNode;
}) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <Layer
      title={title}
      label={t("cards.study.label", { title })}
      position={null}
      onLeave={() => void navigate({ to: exit.href })}
    >
      {children}
    </Layer>
  );
}

// ---------- Keyboard ----------

/** Whether a key press belongs to the focused control rather than to the session's shortcuts. */
function ownedByControl(target: EventTarget, code: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const typing = target.closest("input:not([type=checkbox]):not([type=radio]), textarea") !== null;
  if (typing) return code !== "Enter" && code !== "NumpadEnter";
  if (code === "Space" || code === "Enter" || code === "NumpadEnter") {
    return target.closest("button, a, [role=radio], [role=checkbox], input") !== null;
  }
  return false;
}

/** The digit a key stands for, by physical key (F15): the same in either keyboard language. */
function digitOf(code: string): number | null {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return match === null ? null : Number(match[1]);
}

// ---------- One session ----------

function Session({ title, deck: given, save, exit, retakeHref, next }: SessionProps) {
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
  const [leaving, setLeaving] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  const [said, setSaid] = useState(() =>
    t("cards.study.positionSaid", { position: 1, total: given.length }),
  );
  // Each new card mounts its prompt anew (keyed by card): the prompt takes focus, so a screen reader
  // reads it and the shortcuts reach the layer.
  const focusPrompt = useCallback((node: HTMLHeadingElement | null) => {
    if (node !== null) requestAnimationFrame(() => node.focus());
  }, []);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const checkAbort = useRef<AbortController | null>(null);

  const entry = current(state);
  const done = isDone(state);
  const unsaved = saved === null && !discarded && answeredCount(state) > 0;

  // Closing the tab with answers not yet saved: the browser's own prompt (§8.4).
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (unsaved) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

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
      void runSave(after, false);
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

  const leave = () => {
    if (unsaved && !done) {
      setLeaving(true);
      return;
    }
    void navigate({ to: exit.href });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (entry === null || leaving || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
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
  };

  if (done) {
    return (
      <Layer
        title={title}
        label={t("cards.study.label", { title })}
        position={null}
        onLeave={leave}
      >
        {saved === null ? (
          <Saving failed={saving === "failed"} onRetry={() => void runSave(state, false)} />
        ) : (
          <Summary
            outcome={outcomeOf(saved, deck)}
            exit={exit}
            retake={
              retakeHref !== undefined && saved.length === 1 && saved[0] !== undefined
                ? retakeHref(saved[0])
                : null
            }
            next={next}
          />
        )}
      </Layer>
    );
  }

  if (entry === null) return null;
  const card = entry.card;
  const verdict = state.verdicts[card.id];
  const position = t("cards.study.position", { position: state.index + 1, total: deck.length });
  const answered = state.phase === "answered";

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
        label={t("cards.study.label", { title })}
        position={position}
        onLeave={leave}
        onKeyDown={onKeyDown}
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
            </div>
          ) : null}
        </article>
        <output className="eulen-visually-hidden" aria-live="polite">
          {said}
        </output>
      </Layer>
      <LeaveDialog
        open={leaving}
        count={answeredCount(state)}
        onStay={() => setLeaving(false)}
        onDiscard={() => {
          setLeaving(false);
          setDiscarded(true);
          void navigate({ to: exit.href });
        }}
        onSave={async () => {
          const ok = await runSave(state, true);
          if (ok) {
            setLeaving(false);
            void navigate({ to: exit.href });
          }
          return ok;
        }}
        failed={saving === "failed"}
        saving={saving === "saving"}
      />
    </>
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
                <CardText text={choice} />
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
  outcome,
  exit,
  retake,
  next,
}: {
  outcome: Outcome;
  exit: { href: string; label: string };
  retake: string | null;
  next: ReactNode;
}) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  useEffect(() => headingRef.current?.focus(), []);
  const missed = outcome.missed.length;
  const formatter = useMemo(() => new Intl.NumberFormat(intl.locale), [intl.locale]);
  return (
    <section className="eulen-study-summary" aria-labelledby={headingId}>
      <p className="eulen-study-saved">{t("cards.summary.saved")}</p>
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
            {outcome.missed.map((card) => (
              <li key={card.id}>
                <CardText text={card.prompt} />
                <div className="eulen-study-missed-answer">
                  <span className="eulen-study-label">{t("cards.set.answer")}</span>
                  <CardText text={card.answer} />
                </div>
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
      {next}
      <div className="eulen-study-end">
        {retake !== null && missed > 0 ? (
          <ButtonLink href={retake} render={renderLink} variant="primary">
            {t("cards.summary.retake", { count: missed })}
          </ButtonLink>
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
  const set = useSet(setId).data;
  // The moment the summary opened: what "next review" is measured from.
  const [now] = useState(() => Date.now());
  const timeZone = useMe().data?.timezone ?? undefined;
  if (set === undefined) return null;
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
  // One key per session: a retried save is the same save (A §8.5).
  const [key] = useState(() => crypto.randomUUID());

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
    return [await submitAttempt(client, setId, body, key)];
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
      {(deck) => (
        <Session
          title={setTitle}
          deck={deck}
          save={save}
          exit={exit}
          retakeHref={(saved) => `${setHref}/study?scope=retake&attempt=${saved.id}`}
          next={<NextReview setId={setId} />}
        />
      )}
    </Start>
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

function EmptyNotice({ title, body, href }: { title: string; body: string; href: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <StateMessage
      tone="empty"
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

function DueReview() {
  const t = useT();
  const client = useApiClient();
  const due = useDue();
  const [key] = useState(() => crypto.randomUUID());
  const exit = { href: "/cards", label: t("cards.summary.backAll") };
  const title = t("cards.study.dueTitle");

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

  const save: Save = (state) => {
    const results = [...submissions(state).values()].flat();
    return submitReview(client, results, key);
  };

  return (
    <Start
      // The backend's interleaved order, kept (F9).
      entries={due.data.cards.map((entry) => ({ card: entry.card, setId: entry.card_set_id }))}
      shuffle={false}
      empty={
        <Notice title={title} exit={exit}>
          <StateMessage
            tone="empty"
            title={t("cards.study.nothingDueAll.title")}
            description={t("cards.study.nothingDueAll.body")}
            headingLevel={2}
          />
        </Notice>
      }
    >
      {(deck) => <Session title={title} deck={deck} save={save} exit={exit} />}
    </Start>
  );
}

/** `/cards/review`: every due card across the student's sets, interleaved (F9). */
export function DueReviewScreen() {
  return (
    <CardsI18n>
      <DueReview />
    </CardsI18n>
  );
}
