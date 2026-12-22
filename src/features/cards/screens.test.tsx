import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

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

const { CardsScreen } = await import("./CardsScreen");
const { SetScreen } = await import("./SetScreen");
const { NewSetScreen } = await import("./NewSetScreen");

const SET = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const OTHER = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02";
const FRESH = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a03";
const ITEM = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";
const MESSAGE = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1f";
const COURSE = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f";
/** A made-up catalogue course: test data, never a real university's. */
const NORTHFIELD_COURSE = {
  id: COURSE,
  code: "BIO 101",
  name_en: "Cell biology",
  name_ar: "علم الخلية",
  university: {
    id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e60",
    name_en: "Northfield University",
    name_ar: "جامعة نورثفيلد",
  },
  withdrawn: false,
};

function cardSet(overrides: Record<string, unknown> = {}) {
  return {
    id: SET,
    title: "Cell biology",
    kind: "flashcards",
    created_by: "student",
    created_at: "2026-12-01T09:30:00Z",
    card_count: 12,
    due_count: 0,
    new_count: 0,
    next_due_at: null,
    last_reviewed_at: null,
    source: null,
    ...overrides,
  };
}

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
});

/** Answers `method path` (the path without its query) with `answer`. */
function on(method: string, path: string, answer: (url: string, init?: RequestInit) => Response) {
  handlers.push((url, init) =>
    (init?.method ?? "GET") === method && new URL(url).pathname === path
      ? answer(url, init)
      : undefined,
  );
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
  // Whose cards these are: a student, whom Courses are for.
  queryClient.setQueryData(["me"], { role: "student", timezone: null });
  const router = createRouter({
    routeTree: createRootRoute({ component: Screen }),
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

/** The set page for `SET`. */
function Due() {
  return <SetScreen setId={SET} />;
}

/** Serves `SET` with these counts, and no cards or history. */
function serveSet(overrides: Record<string, unknown>) {
  on("GET", `/v1/card-sets/${SET}`, () => json(200, cardSet(overrides)));
  on("GET", `/v1/card-sets/${SET}/cards`, () => json(200, []));
  on("GET", `/v1/card-sets/${SET}/attempts`, () => json(200, []));
}

function bodyOf(init: RequestInit | undefined): unknown {
  return typeof init?.body === "string" ? JSON.parse(init.body) : null;
}

describe("CardsScreen", () => {
  it("says there are no sets yet, and offers no review", async () => {
    on("GET", "/v1/card-sets", () => json(200, []));
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0 }));
    setup(CardsScreen);
    expect(await screen.findByRole("heading", { name: "No sets yet" })).toBeInTheDocument();
    expect(document.querySelector(".eulen-character")).toHaveAttribute("data-size", "large");
    expect(screen.getByRole("link", { name: "New set" })).toHaveAttribute("href", "/cards/new");
    expect(screen.queryByRole("link", { name: "Review due cards" })).toBeNull();
  });

  it("lists the sets with their schedule, and what is due across them", async () => {
    on("GET", "/v1/card-sets", (url) =>
      new URL(url).searchParams.get("cursor") === "c2"
        ? json(200, [
            cardSet({ id: FRESH, title: "Organic chemistry", kind: "quiz", card_count: 1 }),
          ])
        : json(
            200,
            [
              cardSet({ due_count: 2, next_due_at: "2026-12-01T09:30:00Z" }),
              cardSet({ id: OTHER, title: "Statistics", next_due_at: "2099-01-01T09:30:00Z" }),
            ],
            { "X-Next-Cursor": "c2" },
          ),
    );
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 3 }));
    setup(CardsScreen);

    const due = await screen.findByRole("heading", { name: "3 cards due" });
    expect(due).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review due cards" })).toHaveAttribute(
      "href",
      "/cards/review",
    );

    const list = await screen.findByRole("list", { name: "Your sets" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    const first = within(rows[0]!).getByRole("link");
    expect(first).toHaveAttribute("href", `/cards/${SET}`);
    expect(first).toHaveTextContent("Cell biology");
    expect(first).toHaveTextContent("Flashcards");
    expect(first).toHaveTextContent("12 cards");
    expect(within(rows[0]!).getByText("2 due")).toBeInTheDocument();
    expect(within(rows[1]!).getByRole("link")).toHaveTextContent(/Next review/u);

    await userEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Organic chemistry")).toBeInTheDocument();
    const last = within(list).getAllByRole("listitem")[2]!;
    expect(last).toHaveTextContent("Quiz");
    expect(last).toHaveTextContent("1 card");
    expect(last).toHaveTextContent("Not studied yet");
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("gives each set its menu beside its link: exports it, and deletes it once confirmed", async () => {
    const user = userEvent.setup();
    let sets = [cardSet(), cardSet({ id: OTHER, title: "Statistics" })];
    on("GET", "/v1/card-sets", () => json(200, sets));
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0 }));
    on("POST", "/v1/exports", () => json(500, { error: { code: "internal", message: null } }));
    on("DELETE", `/v1/card-sets/${SET}`, () => {
      sets = sets.filter((set) => set.id !== SET);
      return new Response(null, { status: 204 });
    });
    const { router } = setup(CardsScreen);

    const list = await screen.findByRole("list", { name: "Your sets" });
    const row = within(list).getAllByRole("listitem")[0]!;
    const menu = within(row).getByRole("button", { name: "More for ⁨Cell biology⁩" });
    // Beside the link, never inside it.
    expect(within(row).getByRole("link")).not.toContainElement(menu);
    expect(within(list).getByRole("button", { name: "More for ⁨Statistics⁩" })).toBeInTheDocument();

    await user.click(menu);
    await user.click(await screen.findByRole("menuitem", { name: "Export as CSV" }));
    await waitFor(() => expect(calls("POST", "/v1/exports")).toHaveLength(1));
    expect(bodyOf(calls("POST", "/v1/exports")[0]?.[1])).toMatchObject({
      subject_kind: "card_set",
      subject_id: SET,
      format: "csv",
    });

    await user.click(menu);
    await user.click(await screen.findByRole("menuitem", { name: "Delete set" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Delete “⁨Cell biology⁩”?");
    expect(calls("DELETE", `/v1/card-sets/${SET}`)).toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: "Delete set" }));

    // The list is read again and the set has left it; the student stays on the list.
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(1));
    expect(within(list).queryByText("Cell biology")).toBeNull();
    expect(calls("DELETE", `/v1/card-sets/${SET}`)).toHaveLength(1);
    expect(router.state.location.pathname).toBe("/cards");
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Set deleted" }));
    // Focus goes to the set that took its place, not to the page.
    await waitFor(() => expect(within(list).getByRole("link")).toHaveFocus());
  });

  it("keeps a set whose deletion was refused, and says so", async () => {
    // The refusal is one the client tries again, waiting a random share of its backoff (up to 1.2 s
    // in all) before it gives up; none, here, so the answer is not awaited past the test's patience.
    vi.spyOn(Math, "random").mockReturnValue(0);
    const user = userEvent.setup();
    on("GET", "/v1/card-sets", () => json(200, [cardSet()]));
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0 }));
    on("DELETE", `/v1/card-sets/${SET}`, () =>
      json(500, { error: { code: "internal", message: null } }),
    );
    setup(CardsScreen);
    await user.click(await screen.findByRole("button", { name: "More for ⁨Cell biology⁩" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete set" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete set" }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "We couldn’t delete this set." }),
      ),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cell biology/u, hidden: true })).toBeInTheDocument();
  });

  it("says the list failed in place, with its reference, and tries again", async () => {
    let fail = true;
    on("GET", "/v1/card-sets", () =>
      fail
        ? json(
            403,
            { error: { code: "forbidden", message: null } },
            { "X-Correlation-ID": "ref-7" },
          )
        : json(200, [cardSet()]),
    );
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0 }));
    setup(CardsScreen);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn’t load your sets");
    expect(alert).toHaveTextContent("ref-7");
    fail = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Cell biology")).toBeInTheDocument();
  });
});

describe("SetScreen", () => {
  it("leads with Review when cards are due, and Study all beside it", async () => {
    serveSet({ due_count: 2, new_count: 3, next_due_at: "2026-12-01T09:30:00Z" });
    setup(Due, `/cards/${SET}`);
    expect(
      await screen.findByRole("heading", { name: "Cell biology", level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review 2 due" })).toHaveAttribute(
      "href",
      `/cards/${SET}/study?scope=due`,
    );
    expect(screen.getByRole("link", { name: "Study all" })).toHaveAttribute(
      "href",
      `/cards/${SET}/study?scope=all`,
    );
    expect(screen.getByText("2 due · 3 not studied yet")).toBeInTheDocument();
  });

  it("offers Study alone when nothing is due, with when the next review is", async () => {
    serveSet({ next_due_at: "2099-01-01T09:30:00Z" });
    setup(Due, `/cards/${SET}`);
    expect(await screen.findByRole("link", { name: "Study" })).toHaveAttribute(
      "href",
      `/cards/${SET}/study?scope=all`,
    );
    expect(screen.queryByRole("link", { name: /Review/u })).toBeNull();
    expect(screen.getByText(/^Next review/u)).toBeInTheDocument();
  });

  it("deletes the set after a confirmation naming it, then goes to the list", async () => {
    const user = userEvent.setup();
    serveSet({});
    on("DELETE", `/v1/card-sets/${SET}`, () => new Response(null, { status: 204 }));
    const { router } = setup(Due, `/cards/${SET}`);
    await user.click(await screen.findByRole("button", { name: "More for ⁨Cell biology⁩" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete set" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Delete “⁨Cell biology⁩”?");
    expect(dialog).toHaveTextContent(
      "Its 12 cards, your history with it and its review schedule will be deleted. This can’t be undone.",
    );
    expect(calls("DELETE", `/v1/card-sets/${SET}`)).toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: "Delete set" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/cards"));
    expect(calls("DELETE", `/v1/card-sets/${SET}`)).toHaveLength(1);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Set deleted" }));
  });

  it("says a missing set is not here, with the way back", async () => {
    setup(Due, `/cards/${SET}`);
    expect(await screen.findByRole("heading", { name: "This set isn’t here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Flashcards" })).toHaveAttribute(
      "href",
      "/cards",
    );
  });
});

describe("NewSetScreen", () => {
  it("checks a written set on Save, says what is missing, then saves it once and opens it", async () => {
    const user = userEvent.setup();
    on("GET", "/v1/library/items", () => json(200, []));
    on("POST", "/v1/card-sets", () => json(201, cardSet({ id: FRESH, title: "Verbs" })));
    const { router } = setup(() => <NewSetScreen search={{}} />, "/cards/new");
    await user.click(await screen.findByRole("tab", { name: "Write your own" }));
    await user.click(screen.getByRole("button", { name: "Save set" }));
    expect(await screen.findByText("Give the set a title.")).toBeInTheDocument();
    expect(screen.getByText("Add at least one card.")).toBeInTheDocument();
    expect(calls("POST", "/v1/card-sets")).toHaveLength(0);

    await user.type(screen.getByRole("textbox", { name: "Title" }), "Verbs");
    await user.type(screen.getByRole("textbox", { name: "Question" }), "aller");
    await user.click(screen.getByRole("button", { name: "Save set" }));
    expect(await screen.findByText("Card 1 needs a question and an answer.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Answer" })).toHaveAttribute("aria-invalid", "true");

    await user.type(screen.getByRole("textbox", { name: "Answer" }), "to go");
    await user.click(screen.getByRole("button", { name: "Add card" }));
    await user.click(screen.getByRole("button", { name: "Save set" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/cards/${FRESH}`));
    const [sent] = calls("POST", "/v1/card-sets");
    // The empty second row is left out.
    expect(bodyOf(sent?.[1])).toEqual({
      title: "Verbs",
      kind: "flashcards",
      cards: [{ kind: "flashcard", prompt: "aller", answer: "to go" }],
    });
    expect(new Headers(sent?.[1]?.headers).get("Idempotency-Key")).not.toBeNull();
  });

  it("takes focus to the first field that needs the student, unless they have moved on by then", async () => {
    const user = userEvent.setup();
    on("GET", "/v1/library/items", () => json(200, []));
    setup(() => <NewSetScreen search={{}} />, "/cards/new");
    await user.click(await screen.findByRole("tab", { name: "Write your own" }));
    // The hand-over waits a frame, for the errors to be drawn: held here to place the student's move.
    const frames: FrameRequestCallback[] = [];
    const frame = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    try {
      const save = screen.getByRole("button", { name: "Save set" });
      const title = screen.getByRole("textbox", { name: "Title" });
      await user.click(save);
      await screen.findByText("Give the set a title.");
      // Pressed again, the frame comes with focus still on Save: it goes to the title.
      for (const callback of frames.splice(0)) callback(0);
      expect(title).toHaveFocus();

      save.focus();
      await user.click(save);
      // The student is already in the next field when the frame comes (WebKit in CI, 2026-12-22: the
      // card's answer was typed into the title): focus stays where they are.
      const question = screen.getByRole("textbox", { name: "Question" });
      question.focus();
      for (const callback of frames.splice(0)) callback(0);
      expect(question).toHaveFocus();
    } finally {
      frame.mockRestore();
    }
  });

  it("names a Library item the link chose, and makes a set from it", async () => {
    const user = userEvent.setup();
    on("GET", `/v1/library/items/${ITEM}`, () =>
      json(200, { id: ITEM, kind: "upload", title: "Lecture 4", ingest_status: "ready" }),
    );
    on("POST", "/v1/card-sets/generate", () => json(201, cardSet({ id: FRESH })));
    const { router } = setup(
      () => <NewSetScreen search={{ from: "library_item", id: ITEM, kind: "quiz" }} />,
      "/cards/new",
    );
    expect(await screen.findByText("Lecture 4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Quiz/u })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Make set" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/cards/${FRESH}`));
    const [sent] = calls("POST", "/v1/card-sets/generate");
    expect(bodyOf(sent?.[1])).toEqual({
      source: "library_item",
      source_id: ITEM,
      kind: "quiz",
      count: 10,
    });
  });

  it("names an answer the link chose, and shows a refusal in the backend's words with Plan and usage", async () => {
    const user = userEvent.setup();
    on("POST", "/v1/card-sets/generate", () =>
      json(429, {
        error: { code: "window_exhausted", message: "You’ve used your allowance for now." },
      }),
    );
    setup(() => <NewSetScreen search={{ from: "message", id: MESSAGE }} />, "/cards/new");
    expect(await screen.findByText("An answer in your conversation")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Make set" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn’t make this set.");
    expect(alert).toHaveTextContent("You’ve used your allowance for now.");
    expect(within(alert).getByRole("link", { name: "See plan and usage" })).toHaveAttribute(
      "href",
      "/plan",
    );
    const [sent] = calls("POST", "/v1/card-sets/generate");
    expect(bodyOf(sent?.[1])).toMatchObject({ source: "message", source_id: MESSAGE });
  });

  it("files a set written for a course under it, and leads back to the course", async () => {
    const user = userEvent.setup();
    on("GET", "/v1/library/items", () => json(200, []));
    on("GET", `/v1/courses/${COURSE}`, () => json(200, NORTHFIELD_COURSE));
    on("POST", "/v1/card-sets", () => json(201, cardSet({ id: FRESH, title: "Cells" })));
    const { router } = setup(
      () => <NewSetScreen search={{ course: COURSE }} />,
      `/cards/new?course=${COURSE}`,
    );
    expect(await screen.findByText("For Cell biology · BIO 101")).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to the course" })).toHaveAttribute(
      "href",
      `/courses/${COURSE}`,
    );
    await user.click(screen.getByRole("tab", { name: "Write your own" }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Cells");
    await user.type(screen.getByRole("textbox", { name: "Question" }), "Organelle of respiration");
    await user.type(screen.getByRole("textbox", { name: "Answer" }), "Mitochondrion");
    await user.click(screen.getByRole("button", { name: "Save set" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/cards/${FRESH}`));
    expect(bodyOf(calls("POST", "/v1/card-sets")[0]?.[1])).toEqual({
      title: "Cells",
      kind: "flashcards",
      cards: [{ kind: "flashcard", prompt: "Organelle of respiration", answer: "Mitochondrion" }],
      course_id: COURSE,
    });
  });

  it("files a set made from material for a course under it", async () => {
    const user = userEvent.setup();
    on("GET", `/v1/library/items/${ITEM}`, () =>
      json(200, { id: ITEM, kind: "upload", title: "Lecture 4", ingest_status: "ready" }),
    );
    on("GET", `/v1/courses/${COURSE}`, () => json(200, NORTHFIELD_COURSE));
    on("POST", "/v1/card-sets/generate", () => json(201, cardSet({ id: FRESH })));
    setup(
      () => <NewSetScreen search={{ from: "library_item", id: ITEM, course: COURSE }} />,
      "/cards/new",
    );
    expect(await screen.findByText("Lecture 4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Make set" }));
    await waitFor(() => expect(calls("POST", "/v1/card-sets/generate")).toHaveLength(1));
    expect(bodyOf(calls("POST", "/v1/card-sets/generate")[0]?.[1])).toMatchObject({
      source: "library_item",
      source_id: ITEM,
      course_id: COURSE,
    });
  });

  it("opens on three rows to write, saying it is free, from the three-things start", async () => {
    on("GET", "/v1/library/items", () => json(200, []));
    setup(() => <NewSetScreen search={{ start: "remember" }} />, "/cards/new?start=remember");
    expect(
      await screen.findByText(
        "Write three things you remember from your last lecture, each as a question and its answer. Writing your own cards is free.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("tab", { name: "Write your own" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getAllByRole("textbox", { name: "Question" })).toHaveLength(3);
  });

  it("asks for a source before making, from the Library's items", async () => {
    const user = userEvent.setup();
    on("GET", "/v1/library/items", () =>
      json(200, [
        { id: ITEM, kind: "upload", title: "Lecture 4", ingest_status: "ready" },
        { id: OTHER, kind: "upload", title: "Still reading", ingest_status: "processing" },
      ]),
    );
    setup(() => <NewSetScreen search={{}} />, "/cards/new");
    const group = await screen.findByRole("radiogroup", { name: "Choose from your Library" });
    // A file still being read has no text yet.
    expect(within(group).getAllByRole("radio")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Make set" }));
    expect(
      await screen.findByText("Choose something from your Library first."),
    ).toBeInTheDocument();
    expect(calls("POST", "/v1/card-sets/generate")).toHaveLength(0);
  });
});
