import type { Attempt, Card, CheckResult, Submitted } from "./api";

/**
 * One study session (28-flashcards-architecture.md §8; 29-flashcards.md §4.4–§5): which cards, in what
 * order, where the student is, and what each answer was. Local to the study screen: nothing about a
 * session is saved until it is submitted, and every verdict it holds came from the student (a
 * flashcard's grade, an override) or from the backend's check (a quiz answer). It grades nothing itself.
 */

/** One card in the session, with the set it belongs to (a review across sets holds several). */
export interface SessionCard {
  card: Card;
  setId: string;
  /** Where the card is reviewed because it was missed: what was answered then, and how often. */
  before?: { answer: string | null; timesMissed: number };
}

/** What one answered card came to. */
export interface Verdict {
  correct: boolean;
  /** The student's answer to a quiz card: the chosen option or the typed text. */
  answer: string | null;
  /** The answer the backend expected, for a quiz card. */
  expected: string | null;
  /** Marked "I'm guessing" before Check. */
  guessed: boolean;
  /** A short answer the backend's comparison refused and the student counted as right (F5). */
  overridden: boolean;
}

export type Phase = "asking" | "checking" | "answered";

export interface SessionState {
  cards: readonly SessionCard[];
  /** The card in view; `cards.length` once every card is answered. */
  index: number;
  phase: Phase;
  /** A flashcard's answer is showing. */
  revealed: boolean;
  /** The chosen option, or the typed answer, of the card in view. */
  draft: string;
  guessing: boolean;
  /** The last check failed; the answer is still there to check again. */
  checkFailed: boolean;
  verdicts: Readonly<Record<string, Verdict>>;
}

export type SessionAction =
  | { type: "reveal" }
  | { type: "draft"; value: string }
  | { type: "guessing"; value: boolean }
  | { type: "checking" }
  | { type: "checked"; result: CheckResult }
  | { type: "checkFailed" }
  | { type: "grade"; correct: boolean }
  | { type: "override" }
  | { type: "next" };

/** Fisher–Yates, once per session: order is presentation, so a card is not learned by its place (§8.1). */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const here = out[i];
    const there = out[j];
    if (here === undefined || there === undefined) continue;
    out[i] = there;
    out[j] = here;
  }
  return out;
}

export function startSession(cards: readonly SessionCard[]): SessionState {
  return {
    cards,
    index: 0,
    phase: "asking",
    revealed: false,
    draft: "",
    guessing: false,
    checkFailed: false,
    verdicts: {},
  };
}

/** The card in view, or null at the end. */
export function current(state: SessionState): SessionCard | null {
  return state.cards[state.index] ?? null;
}

export function isDone(state: SessionState): boolean {
  return state.index >= state.cards.length;
}

/** How many cards have a verdict: what leaving early would save. */
export function answeredCount(state: SessionState): number {
  return Object.keys(state.verdicts).length;
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  const entry = current(state);
  if (entry === null) return state;
  const id = entry.card.id;
  switch (action.type) {
    case "reveal":
      return entry.card.kind === "flashcard" && state.phase === "asking"
        ? { ...state, revealed: true }
        : state;
    case "draft":
      return state.phase === "asking"
        ? { ...state, draft: action.value, checkFailed: false }
        : state;
    case "guessing":
      return state.phase === "asking" ? { ...state, guessing: action.value } : state;
    case "checking":
      return state.phase === "asking" && state.draft.trim() !== ""
        ? { ...state, phase: "checking", checkFailed: false }
        : state;
    case "checkFailed":
      return state.phase === "checking" ? { ...state, phase: "asking", checkFailed: true } : state;
    case "checked":
      if (state.phase !== "checking") return state;
      return {
        ...state,
        phase: "answered",
        verdicts: {
          ...state.verdicts,
          [id]: {
            correct: action.result.correct,
            answer: state.draft,
            expected: action.result.expected,
            guessed: state.guessing,
            overridden: false,
          },
        },
      };
    case "grade":
      if (entry.card.kind !== "flashcard" || !state.revealed || state.phase !== "asking")
        return state;
      return {
        ...state,
        phase: "answered",
        verdicts: {
          ...state.verdicts,
          [id]: {
            correct: action.correct,
            answer: null,
            expected: null,
            guessed: false,
            overridden: false,
          },
        },
      };
    case "override": {
      const verdict = state.verdicts[id];
      if (entry.card.kind !== "short_answer" || verdict === undefined || verdict.correct)
        return state;
      return {
        ...state,
        verdicts: { ...state.verdicts, [id]: { ...verdict, correct: true, overridden: true } },
      };
    }
    case "next":
      // A flashcard graded moves on at once; a quiz card waits for its feedback to be read.
      if (state.phase !== "answered") return state;
      return {
        ...state,
        index: state.index + 1,
        phase: "asking",
        revealed: false,
        draft: "",
        guessing: false,
        checkFailed: false,
      };
    default:
      return state;
  }
}

/** One answered card as the backend takes it (A §6.2): which field applies is the card's kind. */
export function toSubmitted(card: Card, verdict: Verdict): Submitted {
  const base: Submitted = { card_id: card.id };
  if (verdict.guessed) base.confident = false;
  if (card.kind === "flashcard") return { ...base, correct: verdict.correct };
  const answered = { ...base, answer: verdict.answer ?? "" };
  return verdict.overridden ? { ...answered, correct: true } : answered;
}

/** The answered cards, in the session's order, grouped by set: what a save sends. */
export function submissions(state: SessionState): Map<string, Submitted[]> {
  const bySet = new Map<string, Submitted[]>();
  for (const { card, setId } of state.cards) {
    const verdict = state.verdicts[card.id];
    if (verdict === undefined) continue;
    const list = bySet.get(setId) ?? [];
    list.push(toSubmitted(card, verdict));
    bySet.set(setId, list);
  }
  return bySet;
}

/** One missed card, with what the student answered (null where they only marked it missed). */
export interface Miss {
  card: Card;
  answer: string | null;
}

/** What the end of a session says, from the attempts the backend saved (§4.5): never from the client's own tally. */
export interface Outcome {
  score: number;
  total: number;
  missed: Miss[];
  guessed: number;
  guessedRight: number;
  /** Quiz cards answered without "I'm guessing" that were wrong (the hypercorrection candidates, F6). */
  sureWrong: number;
}

export function outcomeOf(attempts: readonly Attempt[], cards: readonly SessionCard[]): Outcome {
  const byId = new Map(cards.map(({ card }) => [card.id, card]));
  const outcome: Outcome = {
    score: 0,
    total: 0,
    missed: [],
    guessed: 0,
    guessedRight: 0,
    sureWrong: 0,
  };
  for (const attempt of attempts) {
    outcome.score += attempt.score;
    outcome.total += attempt.total;
    for (const result of attempt.results) {
      const card = byId.get(result.card_id);
      if (!result.correct && card !== undefined) {
        outcome.missed.push({ card, answer: result.answer });
      }
      if (result.confident === false) {
        outcome.guessed += 1;
        if (result.correct) outcome.guessedRight += 1;
      } else if (!result.correct && card !== undefined && card.kind !== "flashcard") {
        outcome.sureWrong += 1;
      }
    }
  }
  return outcome;
}
