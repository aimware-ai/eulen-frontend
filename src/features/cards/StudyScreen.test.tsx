import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { z } from "../../lib/api/zod";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { DraftsProvider, NEW_DRAFT, useDraft } from "../drafts";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
const toast = Object.assign(vi.fn<(input: Record<string, unknown>) => void>(), {
  update: vi.fn<() => void>(),
  dismiss: vi.fn<() => void>(),
});
vi.mock("../../components/toast/toast", () => ({ toast }));
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ onSignOut: () => () => undefined }) }));

type Handler = (url: string, init: RequestInit | undefined) => Response | undefined;

const fetchMock = vi.fn<typeof fetch>();
let handlers: Handler[] = [];

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function calls(method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      (init?.method ?? "GET") === method && new URL(urlOf(input)).pathname === path,
  );
}

/** jsdom has no `DOMMatrixReadOnly`: a button whose words change mid-transition reads one, at rest. */
class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
  handlers = [];
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    for (const handler of handlers) {
      const answer = handler(url, init);
      if (answer !== undefined) return Promise.resolve(answer);
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toast.mockClear();
  localStorage.clear();
  sessionStorage.clear();
});

/** Answers `method path` (the path without its query) with `answer`. */
function on(method: string, path: string, answer: (url: string, init?: RequestInit) => Response) {
  handlers.push((url, init) =>
    (init?.method ?? "GET") === method && new URL(url).pathname === path
      ? answer(url, init)
      : undefined,
  );
}

/** What the new chat's composer would hold. */
function NewChatDraft() {
  return <pre data-testid="draft">{useDraft(NEW_DRAFT).text}</pre>;
}

function setup(Screen: () => ReactElement, at = "/cards", locale: "en" | "ar" = "en") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <DraftsProvider userId="student">
          <Screen />
          <NewChatDraft />
        </DraftsProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: [at] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return { router };
}

const { CARDS_MESSAGES } = await import("./messages");
const EN = CARDS_MESSAGES.en;
const { SetStudyScreen, DueReviewScreen } = await import("./StudyScreen");
const { AttemptScreen } = await import("./AttemptScreen");

const SET = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const OTHER = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02";
const ATTEMPT = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a09";
const schedule = { state: "new", due_at: null, last_reviewed_at: null, reps: 0, lapses: 0 };

function card(n: number, kind: string, extra: Record<string, unknown> = {}) {
  return {
    id: `1b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a0${n}`,
    kind,
    prompt: `Prompt ${n}`,
    answer: `Answer ${n}`,
    choices: null,
    due: false,
    schedule,
    ...extra,
  };
}

const FLASH_1 = card(1, "flashcard");
const FLASH_2 = card(2, "flashcard");
const CHOICE = card(3, "multiple_choice", {
  answer: "Chloroplast",
  choices: ["Mitochondrion", "Chloroplast"],
});
const SHORT = card(4, "short_answer", { answer: "Oxygen" });

function serveSet(cards: unknown[]) {
  on("GET", `/v1/card-sets/${SET}`, () =>
    json(200, {
      id: SET,
      title: "Cell biology",
      kind: "flashcards",
      created_by: "user",
      created_at: "2026-12-01T09:30:00Z",
      card_count: cards.length,
      due_count: 0,
      new_count: 0,
      next_due_at: "2026-12-12T09:30:00Z",
      last_reviewed_at: null,
      source: null,
      course_id: COURSE,
    }),
  );
  on("GET", `/v1/card-sets/${SET}/cards`, () => json(200, cards));
}

const savedSchema = z.object({
  results: z.array(
    z.object({
      card_id: z.string(),
      answer: z.string().optional(),
      confident: z.boolean().optional(),
    }),
  ),
});

/** Answers a save with what the backend would store for `results`, verdicts given. */
function serveSave(path: string, verdicts: boolean[], wrap = false) {
  on("POST", path, (_url, init) => {
    const body = savedSchema.parse(bodyOf(init));
    const attempt = {
      id: ATTEMPT,
      card_set_id: SET,
      score: verdicts.filter(Boolean).length,
      total: body.results.length,
      scope: "set",
      retake_of: null,
      created_at: "2026-12-09T10:00:00Z",
      results: body.results.map((result, index) => ({
        card_id: result.card_id,
        answer: result.answer ?? null,
        correct: verdicts[index] ?? false,
        confident: result.confident ?? null,
        self_graded: false,
      })),
    };
    return json(201, wrap ? { attempts: [attempt] } : attempt);
  });
}

function bodyOf(init: RequestInit | undefined): unknown {
  return typeof init?.body === "string" ? JSON.parse(init.body) : null;
}

function headerOf(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers).get(name);
}

/** No shuffling: Fisher–Yates with the largest draw swaps each card with itself. */
function keepOrder() {
  vi.spyOn(Math, "random").mockReturnValue(0.999);
}

/** The field to type an answer in, once the frame that moves focus to the card's question has passed. */
async function answerField(): Promise<HTMLElement> {
  const field = await screen.findByRole("textbox", { name: "Your answer" });
  await waitFor(() => expect(screen.getByRole("heading", { name: "Question" })).toHaveFocus());
  return field;
}

describe("studying a set", () => {
  it("reveals and grades flashcards by key, saves the whole set once, and shows what was saved", async () => {
    keepOrder();
    serveSet([FLASH_1, FLASH_2]);
    serveSave(`/v1/card-sets/${SET}/attempts`, [false, true]);
    const user = userEvent.setup();
    setup(() => <SetStudyScreen setId={SET} scope="all" attempt={null} />, `/cards/${SET}/study`);

    expect(await screen.findByText("Prompt 1")).toBeVisible();
    expect(screen.getByText("1 of 2")).toBeVisible();
    expect(screen.queryByText("Answer 1")).toBeNull();
    // Grading before the answer is shown does nothing.
    await user.keyboard("2");
    expect(screen.getByText("Prompt 1")).toBeVisible();
    await user.keyboard(" ");
    expect(await screen.findByText("Answer 1")).toBeVisible();
    await user.keyboard("1");
    expect(await screen.findByText("Prompt 2")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Show answer/ }));
    await user.click(await screen.findByRole("button", { name: /Got it/ }));

    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    const saves = calls("POST", `/v1/card-sets/${SET}/attempts`);
    expect(saves).toHaveLength(1);
    expect(bodyOf(saves[0]?.[1])).toEqual({
      results: [
        { card_id: FLASH_1.id, correct: false },
        { card_id: FLASH_2.id, correct: true },
      ],
    });
    expect(headerOf(saves[0]?.[1], "Idempotency-Key")).toMatch(/^[0-9a-f-]{36}$/);
    const missed = screen.getByRole("heading", { name: "Missed" }).parentElement;
    if (missed === null) throw new Error("The missed cards have no section.");
    expect(within(missed).getByText("Prompt 1")).toBeVisible();
    expect(screen.getByRole("link", { name: "Retake the 1 missed" })).toHaveAttribute(
      "href",
      `/cards/${SET}/study?scope=retake&attempt=${ATTEMPT}`,
    );
  });

  it("takes a past session's misses to a new chat about the set's course, unsent", async () => {
    serveSet([CHOICE, SHORT]);
    const attempt = {
      id: ATTEMPT,
      card_set_id: SET,
      score: 1,
      total: 2,
      scope: "set",
      retake_of: null,
      created_at: "2026-12-10T09:30:00Z",
      results: [
        { card_id: CHOICE.id, answer: "Wrong one", correct: false },
        { card_id: SHORT.id, answer: "Right one", correct: true },
      ],
    };
    on("GET", `/v1/card-sets/${SET}/attempts/${ATTEMPT}`, () => json(200, attempt));
    const { router } = setup(() => <AttemptScreen setId={SET} attemptId={ATTEMPT} />);
    await userEvent.click(await screen.findByRole("button", { name: "Go over them in chat" }));
    await waitFor(() =>
      expect(router.state.location).toMatchObject({ pathname: "/", search: { course: COURSE } }),
    );
    const draft = screen.getByTestId("draft").textContent;
    expect(draft).toContain("Go over what I missed in “Cell biology”");
    expect(draft).toContain(
      `1. ${CHOICE.prompt}\nMy answer: Wrong one\nRight answer: ${CHOICE.answer}`,
    );
    expect(draft).not.toContain(SHORT.prompt);
    expect(calls("POST", "/v1/threads")).toHaveLength(0);
  });

  it("checks a quiz answer with the backend at once, and keeps a guess and an override", async () => {
    keepOrder();
    serveSet([CHOICE, SHORT]);
    on("POST", `/v1/card-sets/${SET}/cards/${CHOICE.id}/check`, () =>
      json(200, { correct: true, expected: "Chloroplast" }),
    );
    on("POST", `/v1/card-sets/${SET}/cards/${SHORT.id}/check`, () =>
      json(200, { correct: false, expected: "Oxygen" }),
    );
    serveSave(`/v1/card-sets/${SET}/attempts`, [true, true]);
    const user = userEvent.setup();
    setup(() => <SetStudyScreen setId={SET} scope="all" attempt={null} />, `/cards/${SET}/study`);

    expect(await screen.findByText("Prompt 3")).toBeVisible();
    await user.keyboard("2");
    expect(screen.getByRole("radio", { name: /Chloroplast/ })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "I’m guessing" }));
    await user.click(screen.getByRole("button", { name: /Check/ }));
    expect(await screen.findByText("Right")).toBeVisible();
    expect(screen.getByText("Right answer")).toBeVisible();
    expect(bodyOf(calls("POST", `/v1/card-sets/${SET}/cards/${CHOICE.id}/check`)[0]?.[1])).toEqual({
      answer: "Chloroplast",
    });
    await user.click(screen.getByRole("button", { name: /Next/ }));

    await user.type(await answerField(), "O2");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Not quite")).toBeVisible();
    expect(screen.getByText("Expected")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "I had it right" }));
    expect(screen.getByText("Counted as right, by your call")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Finish/ }));

    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(bodyOf(calls("POST", `/v1/card-sets/${SET}/attempts`)[0]?.[1])).toEqual({
      results: [
        { card_id: CHOICE.id, answer: "Chloroplast", confident: false },
        { card_id: SHORT.id, answer: "O2", correct: true },
      ],
    });
    expect(
      screen.getByText("You marked 1 card as guesses, and got 1 of them right."),
    ).toBeVisible();
  });

  it("keeps the answer when a check fails, and checks it again", async () => {
    keepOrder();
    serveSet([SHORT]);
    let failing = true;
    on("POST", `/v1/card-sets/${SET}/cards/${SHORT.id}/check`, () =>
      failing
        ? json(400, { error: { code: "invalid_scope", message: null } })
        : json(200, { correct: true, expected: "Oxygen" }),
    );
    const user = userEvent.setup();
    setup(() => <SetStudyScreen setId={SET} scope="all" attempt={null} />, `/cards/${SET}/study`);
    await user.type(await answerField(), "Oxygen");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t check your answer.");
    expect(screen.getByRole("textbox", { name: "Your answer" })).toHaveValue("Oxygen");
    failing = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Right")).toBeVisible();
  });

  it("offers to save what was answered when leaving early, as part of the set", async () => {
    keepOrder();
    serveSet([FLASH_1, FLASH_2]);
    serveSave(`/v1/card-sets/${SET}/attempts`, [true]);
    const user = userEvent.setup();
    const { router } = setup(
      () => <SetStudyScreen setId={SET} scope="all" attempt={null} />,
      `/cards/${SET}/study`,
    );
    await screen.findByText("Prompt 1");
    // The prompt has focus, not Leave, so Space shows the answer rather than pressing Leave.
    await waitFor(() => expect(screen.getByRole("heading", { name: "Question" })).toHaveFocus());
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    await screen.findByText("Prompt 2");
    await user.keyboard("{Escape}");
    const dialog = await screen
      .findByRole("alertdialog", {
        name: "Save the 1 card you’ve answered?",
      })
      .catch(() => screen.findByRole("dialog", { name: "Save the 1 card you’ve answered?" }));
    await user.click(within(dialog).getByRole("button", { name: "Save and leave" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/cards/${SET}`));
    expect(bodyOf(calls("POST", `/v1/card-sets/${SET}/attempts`)[0]?.[1])).toEqual({
      results: [{ card_id: FLASH_1.id, correct: true }],
      scope: "cards",
    });
  });

  it("leaves as asked once a save under way when leaving has finished", async () => {
    keepOrder();
    serveSet([FLASH_1]);
    serveSave(`/v1/card-sets/${SET}/attempts`, [true]);
    const answers = fetchMock.getMockImplementation();
    if (answers === undefined) throw new Error("Nothing answers the requests.");
    const held = Promise.withResolvers<void>();
    fetchMock.mockImplementation(async (input, init) => {
      if (init?.method === "POST") await held.promise;
      return answers(input, init);
    });
    const user = userEvent.setup();
    const { router } = setup(
      () => <SetStudyScreen setId={SET} scope="all" attempt={null} />,
      `/cards/${SET}/study`,
    );
    await user.click(await screen.findByRole("button", { name: /Show answer/ }));
    await user.click(await screen.findByRole("button", { name: /Got it/ }));
    // The whole session is being saved: leaving now waits for it.
    void router.navigate({ to: "/cards" });
    await screen.findByRole("dialog", { name: "Save the 1 card you’ve answered?" });
    held.resolve();
    await waitFor(() => expect(router.state.location.pathname).toBe("/cards"));
    expect(calls("POST", `/v1/card-sets/${SET}/attempts`)).toHaveLength(1);
  });

  it("checks a focused choice with Enter, and asks before any navigation drops an answer", async () => {
    keepOrder();
    serveSet([CHOICE, FLASH_1]);
    on("POST", `/v1/card-sets/${SET}/cards/${CHOICE.id}/check`, () =>
      json(200, { correct: false, expected: "Chloroplast" }),
    );
    const user = userEvent.setup();
    const { router } = setup(
      () => <SetStudyScreen setId={SET} scope="all" attempt={null} />,
      `/cards/${SET}/study`,
    );
    const choice = await screen.findByRole("radio", { name: /Mitochondrion/ });
    await user.click(choice);
    expect(choice).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Not quite")).toBeVisible();
    // Answered and not saved: a navigation the session did not start is held for the student's choice.
    void router.navigate({ to: "/cards" });
    const dialog = await screen.findByRole("dialog", { name: "Save the 1 card you’ve answered?" });
    await user.click(within(dialog).getByRole("button", { name: "Keep studying" }));
    expect(router.state.location.pathname).toBe(`/cards/${SET}/study`);
    expect(screen.getByText("Not quite")).toBeVisible();
  });

  it("asks how much time there is before reviewing a set's due cards, never before studying it all", async () => {
    serveSet([FLASH_1, FLASH_2]);
    const user = userEvent.setup();
    setup(() => <SetStudyScreen setId={SET} scope="due" attempt={null} />, `/cards/${SET}/study`);
    expect(
      await screen.findByRole("heading", { name: "How much time do you have today?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "20 minutes" }));
    expect(await screen.findByText("Prompt 1")).toBeVisible();
    expect(screen.getByText("About 20 minutes left")).toBeVisible();
  });

  it("says so when nothing in the set is due", async () => {
    serveSet([]);
    setup(() => <SetStudyScreen setId={SET} scope="due" attempt={null} />, `/cards/${SET}/study`);
    expect(
      await screen.findByRole("heading", { name: "Nothing is due in this set" }),
    ).toBeVisible();
    // Eulen at rest, as across every set's due cards: nothing to do now.
    const character = document.querySelector(".eulen-character");
    expect(character).toHaveAttribute("data-state", "sleeping");
    expect(character).toHaveAttribute("data-size", "large");
    expect(screen.getByRole("link", { name: "Study all" })).toHaveAttribute(
      "href",
      `/cards/${SET}/study`,
    );
  });
});

const COURSE = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a07";
const OTHER_CARD = card(5, "flashcard");

/** Two due cards from two sets, in the backend's interleaved order; the asked addresses are kept. */
function serveDue(): string[] {
  const asked: string[] = [];
  on("GET", "/v1/card-reviews/due", (url) => {
    asked.push(url);
    return json(200, {
      cards: [
        {
          card_set_id: SET,
          card_set_title: "Cell biology",
          card_set_kind: "flashcards",
          card: FLASH_1,
        },
        {
          card_set_id: OTHER,
          card_set_title: "Optics",
          card_set_kind: "flashcards",
          card: OTHER_CARD,
        },
      ],
      total_due: 2,
    });
  });
  return asked;
}

/** A clock the test moves: the session reads the time it started and the time each card ends. */
function holdClock() {
  const clock = { now: Date.UTC(2026, 11, 21, 9, 0, 0) };
  vi.spyOn(Date, "now").mockImplementation(() => clock.now);
  return clock;
}

describe("reviewing before an exam", () => {
  it("goes through the exam's cards, due yet or not, and never calls them due", async () => {
    const course = "2b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
    const exam = "2b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02";
    on("GET", `/v1/card-reviews/exam/${exam}`, () =>
      json(200, {
        cards: [
          {
            card_set_id: SET,
            card_set_title: "Cell biology",
            card_set_kind: "flashcards",
            card: FLASH_1,
          },
        ],
        coming_due: 0,
        not_started: 1,
      }),
    );
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={course} exam={exam} />, "/cards/review");
    expect(await screen.findByText(/^1 card to go through before it\./)).toBeVisible();
    expect(screen.queryByText(/due/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "No limit" }));
    expect(await screen.findByText("Prompt 1")).toBeVisible();
    expect(calls("GET", "/v1/card-reviews/due")).toHaveLength(0);
  });
});

describe("reviewing what's due across sets", () => {
  it("keeps the backend's interleaved order and saves every set's cards together", async () => {
    const other = OTHER_CARD;
    serveDue();
    serveSave("/v1/card-reviews", [true, false], true);
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={null} />, "/cards/review");
    // How much time there is comes first; No limit starts the session with no clock.
    expect(
      await screen.findByRole("heading", { name: "How much time do you have today?" }),
    ).toBeVisible();
    expect(screen.getByText(/^2 cards are due\./)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "No limit" }));
    expect(await screen.findByText("Prompt 1")).toBeVisible();
    expect(screen.queryByText(/minutes? left/)).toBeNull();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Question" })).toHaveFocus());
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    expect(await screen.findByText("Prompt 5")).toBeVisible();
    await user.keyboard(" ");
    await screen.findByText("Answer 5");
    await user.keyboard("1");
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(bodyOf(calls("POST", "/v1/card-reviews")[0]?.[1])).toEqual({
      results: [
        { card_id: FLASH_1.id, correct: true },
        { card_id: other.id, correct: false },
      ],
    });
    // A review across sets has no single attempt to retake.
    expect(screen.queryByRole("link", { name: /Retake/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to Flashcards" })).toHaveAttribute(
      "href",
      "/cards",
    );
    expect(screen.getByText("2 cards in under a minute")).toBeVisible();
  });

  it("shows the time left, offers to finish when it is up, and saves only what was done", async () => {
    const clock = holdClock();
    serveDue();
    serveSave("/v1/card-reviews", [true], true);
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={null} />, "/cards/review");
    await user.click(await screen.findByRole("button", { name: "5 minutes" }));
    expect(await screen.findByText("Prompt 1")).toBeVisible();
    expect(screen.getByText("About 5 minutes left")).toBeVisible();

    clock.now += 5 * 60_000 + 1_000;
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    // The next card waits for the student's choice, and says what is done and what is left.
    const up = await screen.findByRole("heading", { name: "Your time is up" });
    // Focus moves on the next frame.
    await waitFor(() => expect(up).toHaveFocus());
    expect(screen.getByText("You reviewed 1 card. 1 is still due.")).toBeVisible();
    expect(screen.queryByText("Prompt 5")).toBeNull();
    // A shortcut does nothing to the card behind the offer.
    await user.keyboard(" ");
    expect(screen.queryByText("Answer 5")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Finish here" }));
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(bodyOf(calls("POST", "/v1/card-reviews")[0]?.[1])).toEqual({
      results: [{ card_id: FLASH_1.id, correct: true }],
    });
    expect(screen.getByText("1 card in 5 minutes")).toBeVisible();
  });

  it("keeps going past the time when asked, with no clock and no second offer", async () => {
    const clock = holdClock();
    serveDue();
    serveSave("/v1/card-reviews", [true, true], true);
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={null} />, "/cards/review");
    await user.click(await screen.findByRole("button", { name: "10 minutes" }));
    await screen.findByText("Prompt 1");
    clock.now += 11 * 60_000;
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    await user.click(await screen.findByRole("button", { name: "Keep going" }));
    expect(await screen.findByText("Prompt 5")).toBeVisible();
    expect(screen.queryByText(/left|time is up/)).toBeNull();
    clock.now += 60_000;
    await user.keyboard(" ");
    await screen.findByText("Answer 5");
    await user.keyboard("2");
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(screen.getByText("2 cards in 12 minutes")).toBeVisible();
  });

  it("reviews one course's cards, and leads back to the course", async () => {
    const asked = serveDue();
    serveSave("/v1/card-reviews", [true, true], true);
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={COURSE} />, `/cards/review?course=${COURSE}`);
    await user.click(await screen.findByRole("button", { name: "No limit" }));
    await screen.findByText("Prompt 1");
    expect(new URL(asked[0] ?? "").searchParams.get("course_id")).toBe(COURSE);
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    await screen.findByText("Prompt 5");
    await user.keyboard(" ");
    await screen.findByText("Answer 5");
    await user.keyboard("2");
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to the course" })).toHaveAttribute(
      "href",
      `/courses/${COURSE}`,
    );
  });

  it("asks in Arabic, with Arabic plural forms", async () => {
    setDeviceLocale("ar");
    onTestFinished(() => setDeviceLocale("en"));
    serveDue();
    setup(() => <DueReviewScreen course={null} />, "/cards/review", "ar");
    expect(await screen.findByRole("heading", { name: "كم لديك من الوقت اليوم؟" })).toBeVisible();
    expect(screen.getByText(/^حان موعد بطاقتين\./)).toBeVisible();
    expect(screen.getByRole("button", { name: "٥ دقائق" })).toBeVisible();
    expect(screen.getByRole("button", { name: "٢٠ دقيقة" })).toBeVisible();
    expect(screen.getByRole("button", { name: "بلا حدّ" })).toBeVisible();
  });
});

function serveMissed() {
  on("GET", "/v1/card-reviews/missed", () =>
    json(200, {
      cards: [
        {
          card_set_id: SET,
          card_set_title: "Cell biology",
          card_set_kind: "flashcards",
          card: FLASH_1,
        },
      ],
      total: 1,
    }),
  );
}

describe("going over what was missed", () => {
  it("starts at once, without asking for time, and saves as a review does", async () => {
    serveMissed();
    serveSave("/v1/card-reviews", [true], true);
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={null} missed />, "/cards/review");
    expect(await screen.findByText("Prompt 1")).toBeVisible();
    expect(screen.queryByText("How much time do you have today?")).toBeNull();
    expect(calls("GET", "/v1/card-reviews/due")).toHaveLength(0);
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(bodyOf(calls("POST", "/v1/card-reviews")[0]?.[1])).toEqual({
      results: [{ card_id: FLASH_1.id, correct: true }],
    });
  });

  it("shows the last wrong answer and how often it was missed only once answered again", async () => {
    const quiz = card(2, "short_answer");
    on("GET", "/v1/card-reviews/missed", () =>
      json(200, {
        cards: [
          {
            card_set_id: SET,
            card_set_title: "Cell biology",
            card_set_kind: "quiz",
            card: quiz,
            last_answer: "The nucleus",
            answered_at: "2026-12-20T09:00:00Z",
            times_missed: 3,
          },
        ],
        total: 1,
      }),
    );
    on("POST", `/v1/card-sets/${SET}/cards/${quiz.id}/check`, () =>
      json(200, { correct: true, expected: "Answer 2" }),
    );
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={null} missed />, "/cards/review");
    await screen.findByText("Prompt 2");
    expect(screen.queryByText(/The nucleus/)).toBeNull();
    // Where the layer puts it as it opens: words typed before that would go there.
    await waitFor(() => expect(screen.getByRole("heading", { name: "Question" })).toHaveFocus());
    await user.type(screen.getByRole("textbox"), "Answer 2");
    await user.click(screen.getByRole("button", { name: /^Check/ }));
    expect(await screen.findByText(/Last time you answered/)).toHaveTextContent(
      /The nucleus.*Missed 3 times so far\./,
    );
  });

  it("says when nothing is left to go over", async () => {
    on("GET", "/v1/card-reviews/missed", () => json(200, { cards: [], total: 0 }));
    setup(() => <DueReviewScreen course={null} missed />, "/cards/review");
    expect(await screen.findByText(EN["cards.study.nothingMissed.title"])).toBeVisible();
  });
});

describe("a study session", () => {
  const ITEM = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";
  const session = (cards: unknown[]) =>
    on("GET", "/v1/card-reviews/session", () =>
      json(200, {
        cards,
        for_exams: cards.length,
        due: 0,
        missed: 0,
        reading: { item_id: ITEM, title: "Lecture 4", page: 7 },
      }),
    );

  it("asks for time, saves as a review does, then leads back to the page left open", async () => {
    session([
      {
        card_set_id: SET,
        card_set_title: "Cell biology",
        card_set_kind: "flashcards",
        card: FLASH_1,
      },
    ]);
    serveSave("/v1/card-reviews", [true], true);
    const user = userEvent.setup();
    setup(() => <DueReviewScreen course={null} session />, "/cards/review");
    expect(await screen.findByText(/^1 card, the most pressing first\./)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "20 minutes" }));
    await screen.findByText("Prompt 1");
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("2");
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(screen.getByRole("link", { name: "Continue reading" })).toHaveAttribute(
      "href",
      `/read/library/${ITEM}?page=7`,
    );
  });

  it("offers the page to read on from when there are no cards", async () => {
    session([]);
    setup(() => <DueReviewScreen course={null} session />, "/cards/review");
    expect(await screen.findByText(EN["cards.session.nothing.title"])).toBeVisible();
    expect(screen.getByRole("link", { name: "Continue reading" })).toBeVisible();
  });
});

describe("why an answer is right", () => {
  const SOURCED = card(1, "flashcard", {
    explanation: "Because spindles pull them apart.",
    evidence: {
      quote: "The spindle separates the chromatids.",
      page: 42,
      title: "Lecture 4",
      file: { kind: "library_item", id: "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e" },
    },
  });

  it("comes with the answer, never before it, and opens the page in a new tab", async () => {
    keepOrder();
    serveSet([SOURCED, FLASH_2]);
    const user = userEvent.setup();
    setup(() => <SetStudyScreen setId={SET} scope="all" attempt={null} />, `/cards/${SET}/study`);
    await screen.findByText("Prompt 1");
    expect(screen.queryByText("Because spindles pull them apart.")).toBeNull();
    expect(screen.queryByText("The spindle separates the chromatids.")).toBeNull();
    await user.keyboard(" ");
    expect(await screen.findByText("Because spindles pull them apart.")).toBeVisible();
    expect(screen.getByText("The spindle separates the chromatids.")).toBeVisible();
    const link = screen.getByRole("link", { name: /page 42/ });
    expect(link.getAttribute("href")).toMatch(
      /^\/read\/library\/5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e\?.*page=42/,
    );
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("looks back at the last card without changing its answer, and returns to this one", async () => {
    keepOrder();
    serveSet([SOURCED, FLASH_2]);
    serveSave(`/v1/card-sets/${SET}/attempts`, [false, true]);
    const user = userEvent.setup();
    setup(() => <SetStudyScreen setId={SET} scope="all" attempt={null} />, `/cards/${SET}/study`);
    await screen.findByText("Prompt 1");
    expect(screen.queryByRole("button", { name: EN["cards.study.previous"] })).toBeNull();
    await user.keyboard(" ");
    await screen.findByText("Answer 1");
    await user.keyboard("1");
    await screen.findByText("Prompt 2");
    await user.click(screen.getByRole("button", { name: EN["cards.study.previous"] }));
    expect(await screen.findByText("Answer 1")).toBeVisible();
    expect(screen.getByText("Because spindles pull them apart.")).toBeVisible();
    // A grade pressed here would be the next card's: nothing is taken.
    await user.keyboard("2");
    expect(screen.getByText("Prompt 1")).toBeVisible();
    await user.click(screen.getByRole("button", { name: EN["cards.study.resume"] }));
    expect(await screen.findByText("Prompt 2")).toBeVisible();
    await user.keyboard(" ");
    await screen.findByText("Answer 2");
    await user.keyboard("2");
    expect(await screen.findByText("Session saved")).toBeVisible();
    expect(bodyOf(calls("POST", `/v1/card-sets/${SET}/attempts`)[0]?.[1])).toEqual({
      results: [
        { card_id: SOURCED.id, correct: false },
        { card_id: FLASH_2.id, correct: true },
      ],
    });
  });
});
