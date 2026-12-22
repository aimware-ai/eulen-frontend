import { describe, expect, it } from "vitest";
import type { Attempt, Card } from "./api";
import {
  answeredCount,
  current,
  isDone,
  outcomeOf,
  sessionReducer,
  type SessionState,
  shuffled,
  startSession,
  submissions,
  toSubmitted,
} from "./session";

const schedule = { state: "new", due_at: null, last_reviewed_at: null, reps: 0, lapses: 0 };

function card(id: string, kind: string, extra: Partial<Card> = {}): Card {
  return {
    id,
    kind,
    prompt: `prompt ${id}`,
    answer: `answer ${id}`,
    choices: null,
    explanation: null,
    evidence: null,
    due: false,
    schedule,
    ...extra,
  };
}

const FLASH = card("00000000-0000-4000-8000-000000000001", "flashcard");
const CHOICE = card("00000000-0000-4000-8000-000000000002", "multiple_choice", {
  answer: "B",
  choices: ["A", "B", "C"],
});
const SHORT = card("00000000-0000-4000-8000-000000000003", "short_answer", { answer: "mitosis" });
const SET = "10000000-0000-4000-8000-000000000000";
const OTHER = "20000000-0000-4000-8000-000000000000";

function run(state: SessionState, ...actions: Parameters<typeof sessionReducer>[1][]) {
  return actions.reduce(sessionReducer, state);
}

describe("a study session", () => {
  it("grades a flashcard only after its answer is shown, then moves on", () => {
    let state = startSession([{ card: FLASH, setId: SET }]);
    state = run(state, { type: "grade", correct: true });
    expect(answeredCount(state)).toBe(0);
    state = run(state, { type: "reveal" }, { type: "grade", correct: false }, { type: "next" });
    expect(isDone(state)).toBe(true);
    expect(state.verdicts[FLASH.id]).toMatchObject({ correct: false, answer: null });
  });

  it("checks a quiz answer only when there is one, and keeps the backend's verdict", () => {
    let state = startSession([{ card: CHOICE, setId: SET }]);
    state = run(state, { type: "checking" });
    expect(state.phase).toBe("asking");
    state = run(
      state,
      { type: "draft", value: "A" },
      { type: "guessing", value: true },
      { type: "checking" },
    );
    expect(state.phase).toBe("checking");
    // The answer cannot change while it is being checked.
    state = run(state, { type: "draft", value: "C" });
    expect(state.draft).toBe("A");
    state = run(state, { type: "checked", result: { correct: false, expected: "B" } });
    expect(state.verdicts[CHOICE.id]).toEqual({
      correct: false,
      answer: "A",
      expected: "B",
      guessed: true,
      overridden: false,
    });
    expect(current(state)?.card.id).toBe(CHOICE.id);
    state = run(state, { type: "next" });
    expect(isDone(state)).toBe(true);
  });

  it("keeps the answer for another try when a check fails", () => {
    const state = run(
      startSession([{ card: SHORT, setId: SET }]),
      { type: "draft", value: "meiosis" },
      { type: "checking" },
      { type: "checkFailed" },
    );
    expect(state).toMatchObject({ phase: "asking", draft: "meiosis", checkFailed: true });
  });

  it("lets a short answer, and only a short answer, be counted right by the student", () => {
    let state = run(
      startSession([
        { card: SHORT, setId: SET },
        { card: CHOICE, setId: SET },
      ]),
      { type: "draft", value: "cell division" },
      { type: "checking" },
      { type: "checked", result: { correct: false, expected: "mitosis" } },
      { type: "override" },
    );
    expect(state.verdicts[SHORT.id]).toMatchObject({ correct: true, overridden: true });
    state = run(
      state,
      { type: "next" },
      { type: "draft", value: "A" },
      { type: "checking" },
      { type: "checked", result: { correct: false, expected: "B" } },
      { type: "override" },
    );
    expect(state.verdicts[CHOICE.id]).toMatchObject({ correct: false, overridden: false });
  });

  it("sends each kind's own field, marks guesses, and groups by set in the session's order", () => {
    const state = run(
      startSession([
        { card: FLASH, setId: SET },
        { card: SHORT, setId: OTHER },
        { card: CHOICE, setId: SET },
      ]),
      { type: "reveal" },
      { type: "grade", correct: true },
      { type: "next" },
      { type: "draft", value: "cell division" },
      { type: "guessing", value: true },
      { type: "checking" },
      { type: "checked", result: { correct: false, expected: "mitosis" } },
      { type: "override" },
    );
    const sent = submissions(state);
    expect([...sent.keys()]).toEqual([SET, OTHER]);
    expect(sent.get(SET)).toEqual([{ card_id: FLASH.id, correct: true }]);
    expect(sent.get(OTHER)).toEqual([
      { card_id: SHORT.id, answer: "cell division", correct: true, confident: false },
    ]);
    expect(
      toSubmitted(CHOICE, {
        correct: true,
        answer: "B",
        expected: "B",
        guessed: false,
        overridden: false,
      }),
    ).toEqual({ card_id: CHOICE.id, answer: "B" });
  });

  it("shuffles without losing or repeating a card", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const out = shuffled(items, random);
    expect(out.toSorted((a, b) => a - b)).toEqual(items);
    expect(out).not.toEqual(items);
  });

  it("reads the end of a session from what the backend saved", () => {
    const attempt = (results: Attempt["results"]): Attempt => ({
      id: "30000000-0000-4000-8000-000000000000",
      card_set_id: SET,
      score: results.filter((r) => r.correct).length,
      total: results.length,
      scope: "set",
      retake_of: null,
      created_at: "2026-12-09T10:00:00Z",
      results,
    });
    const outcome = outcomeOf(
      [
        attempt([
          { card_id: FLASH.id, answer: null, correct: false, confident: null, self_graded: false },
          { card_id: CHOICE.id, answer: "A", correct: false, confident: null, self_graded: false },
        ]),
        attempt([
          { card_id: SHORT.id, answer: "x", correct: true, confident: false, self_graded: false },
        ]),
      ],
      [
        { card: FLASH, setId: SET },
        { card: CHOICE, setId: SET },
        { card: SHORT, setId: OTHER },
      ],
    );
    expect(outcome).toMatchObject({
      score: 1,
      total: 3,
      guessed: 1,
      guessedRight: 1,
      sureWrong: 1,
    });
    expect(outcome.missed.map((miss) => miss.card.id)).toEqual([FLASH.id, CHOICE.id]);
  });
});
