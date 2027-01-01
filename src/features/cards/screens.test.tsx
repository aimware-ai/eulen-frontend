import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { isolate } from "../../lib/i18n/isolate";
import { DraftsProvider } from "../drafts";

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
const { default: PassageCard } = await import("./PassageCard");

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

function groupOf(id: string, name: string, role: string) {
  return {
    id,
    name,
    owner_user_id: OTHER,
    role,
    open_reports: null,
    members_may_steer_others: false,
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
        <DraftsProvider userId="student-1">
          <RouterProvider router={router} />
        </DraftsProvider>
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

/** Flashcards with one card to study in a session, chosen for these reasons. */
async function withSession(counts: Record<string, number>) {
  const entry = {
    card_set_id: SET,
    card_set_title: "Cell biology",
    card_set_kind: "flashcards",
    card: {
      id: FRESH,
      kind: "flashcard",
      prompt: "ATP?",
      answer: "Mitochondria",
      due: true,
      schedule: { state: "review", reps: 1, lapses: 0 },
    },
  };
  on("GET", "/v1/card-sets", () => json(200, [cardSet()]));
  on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0, total_new: 0 }));
  on("GET", "/v1/card-reviews/session", () =>
    json(200, { cards: [entry], for_exams: 0, due: 0, missed: 0, reading: null, ...counts }),
  );
  setup(CardsScreen);
  await waitFor(() => expect(calls("GET", "/v1/card-reviews/session")).toHaveLength(1));
  await screen.findByRole("list", { name: "Your sets" });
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
            cardSet({
              id: FRESH,
              title: "Organic chemistry",
              kind: "quiz",
              card_count: 1,
              new_count: 1,
            }),
          ])
        : json(
            200,
            [
              cardSet({ due_count: 2, new_count: 4, next_due_at: "2026-12-01T09:30:00Z" }),
              cardSet({ id: OTHER, title: "Statistics", next_due_at: "2099-01-01T09:30:00Z" }),
            ],
            { "X-Next-Cursor": "c2" },
          ),
    );
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 3, total_new: 5 }));
    setup(CardsScreen);

    const due = await screen.findByRole("heading", { name: "3 cards due" });
    expect(due).toBeInTheDocument();
    expect(screen.getByText("5 cards not studied yet")).toBeInTheDocument();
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
    expect(first).toHaveTextContent("4 not studied yet");
    expect(within(rows[0]!).getByText("2 due")).toBeInTheDocument();
    expect(within(rows[1]!).getByRole("link")).toHaveTextContent(/Next review/u);

    await userEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Organic chemistry")).toBeInTheDocument();
    const last = within(list).getAllByRole("listitem")[2]!;
    expect(last).toHaveTextContent("Quiz");
    expect(last).toHaveTextContent("1 card");
    expect(last).toHaveTextContent("1 not studied yet");
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("offers to go over the cards last answered wrong, even with nothing due", async () => {
    on("GET", "/v1/card-sets", () => json(200, [cardSet()]));
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0, total_new: 0 }));
    on("GET", "/v1/card-reviews/missed", () => json(200, { cards: [], total: 4 }));
    setup(CardsScreen);
    expect(await screen.findByRole("link", { name: "Go over them" })).toHaveAttribute(
      "href",
      "/cards/review?missed=true",
    );
  });

  it("offers one study session when there is more than one kind of thing to study", async () => {
    await withSession({ for_exams: 2, missed: 1 });
    expect(await screen.findByRole("link", { name: "Start a study session" })).toHaveAttribute(
      "href",
      "/cards/review?session=true",
    );
  });

  it("offers no study session for what is due alone, which has its own way in", async () => {
    await withSession({ due: 3 });
    expect(screen.queryByRole("link", { name: "Start a study session" })).toBeNull();
  });

  it("shares a set with the groups the student may post in, and with no others", async () => {
    let shared: string[] = [];
    on("GET", "/v1/card-sets", () => json(200, [cardSet()]));
    on("GET", "/v1/study-groups", () =>
      json(200, [groupOf(FRESH, "Biology", "contributor"), groupOf(OTHER, "Statistics", "reader")]),
    );
    on("GET", `/v1/card-sets/${SET}/study-groups`, () => json(200, shared));
    on("PUT", `/v1/study-groups/${FRESH}/card-sets/${SET}`, () => {
      shared = [FRESH];
      return json(200, {
        card_set_id: SET,
        title: "Cell biology",
        kind: "flashcards",
        card_count: 12,
        shared_by_user_id: OTHER,
        shared_at: "2026-12-23T09:00:00Z",
      });
    });
    const user = userEvent.setup();
    setup(CardsScreen);
    await user.click(await screen.findByRole("button", { name: /^More for / }));
    await user.click(await screen.findByRole("menuitem", { name: "Share with a group…" }));
    const dialog = await screen.findByRole("dialog", { name: "Share this set" });
    const toggle = await within(dialog).findByRole("switch", { name: "Biology" });
    expect(within(dialog).getAllByRole("switch")).toHaveLength(1);
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
    expect(calls("PUT", `/v1/study-groups/${FRESH}/card-sets/${SET}`)).toHaveLength(1);
  });

  it("offers a way to start new cards when none is due, in the set that holds them", async () => {
    on("GET", "/v1/card-sets", () =>
      json(200, [cardSet({ id: OTHER, title: "Statistics" }), cardSet({ new_count: 8 })]),
    );
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0, total_new: 8 }));
    setup(CardsScreen);
    expect(
      await screen.findByRole("heading", { name: "8 cards not studied yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Start with ⁨Cell biology⁩.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start studying" })).toHaveAttribute(
      "href",
      `/cards/${SET}/study?scope=all`,
    );
    expect(screen.queryByRole("link", { name: "Review due cards" })).toBeNull();
  });

  it("moves a set to another course from its menu, naming both, and puts it back on Undo", async () => {
    const user = userEvent.setup();
    const optics = { ...NORTHFIELD_COURSE, id: OTHER, code: "PHY 230", name_en: "Optics" };
    let course = COURSE;
    on("GET", "/v1/card-sets", () => json(200, [cardSet({ course_id: course })]));
    on("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0 }));
    on("GET", `/v1/courses/${COURSE}`, () => json(200, NORTHFIELD_COURSE));
    on("GET", `/v1/courses/${OTHER}`, () => json(200, optics));
    on("GET", "/v1/course-activity", () =>
      json(200, [
        { course: NORTHFIELD_COURSE, last_activity_at: "2026-12-20T09:00:00Z" },
        { course: optics, last_activity_at: "2026-12-19T09:00:00Z" },
      ]),
    );
    const filedUnder: unknown[] = [];
    on("PATCH", `/v1/card-sets/${SET}`, (_, init) => {
      const body = bodyOf(init);
      filedUnder.push(body);
      course = JSON.stringify(body).includes(OTHER) ? OTHER : COURSE;
      return json(200, cardSet({ course_id: course }));
    });
    setup(CardsScreen);
    const menu = await screen.findByRole("button", { name: "More for ⁨Cell biology⁩" });
    await user.click(menu);
    await user.click(await screen.findByRole("menuitem", { name: "Move to another course" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Choose a course for ⁨Cell biology⁩",
    });
    // The course it is in is named, and cannot be chosen.
    expect(
      await within(dialog).findByText(
        "It’s in ⁨Cell biology⁩ now. Moving it takes it out of there.",
      ),
    ).toBeInTheDocument();
    const group = await within(dialog).findByRole("group", { name: "Courses you’re working in" });
    expect(within(group).getByRole("radio", { name: /Cell biology/u })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(within(group).getByRole("radio", { name: /Optics/u }));
    await user.click(within(dialog).getByRole("button", { name: "Move" }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Moved ⁨Cell biology⁩ from ⁨Cell biology⁩ to ⁨Optics⁩" }),
      ),
    );
    await waitFor(() => expect(menu).toHaveFocus());
    const undo = toast.mock.calls.at(-1)?.[0]["action"];
    if (typeof undo !== "object" || undo === null || !("onAction" in undo)) {
      throw new Error("The move was said without Undo.");
    }
    if (typeof undo.onAction === "function") undo.onAction();
    await waitFor(() => expect(filedUnder).toEqual([{ course_id: OTHER }, { course_id: COURSE }]));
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

/** One card as the backend serves it. */
function servedCard(id: string, prompt: string, answer: string, extra: object = {}) {
  return {
    id,
    kind: "flashcard",
    prompt,
    answer,
    choices: null,
    explanation: null,
    evidence: null,
    due: false,
    schedule: { state: "new", due_at: null, last_reviewed_at: null, reps: 0, lapses: 0 },
    ...extra,
  };
}

function serveCards(set: Record<string, unknown>, cards: () => unknown[]) {
  on("GET", `/v1/card-sets/${SET}`, () => json(200, cardSet(set)));
  on("GET", `/v1/card-sets/${SET}/cards`, () => json(200, cards()));
  on("GET", `/v1/card-sets/${SET}/attempts`, () => json(200, []));
}

/** The terms listed, in their order on screen. */
const terms = () =>
  [...document.querySelectorAll(".eulen-cards-term")].map((term) => term.textContent);

describe("a set's cards", () => {
  const FIRST = servedCard(OTHER, "Osmosis", "Water across a membrane");
  const SECOND = servedCard(FRESH, "Mitosis", "Division of the nucleus");

  it("says that a set's source, and a card's words, are from a retracted paper", async () => {
    const evidence = {
      quote: "Water moves towards the solute.",
      page: null,
      title: "A withdrawn study",
      file: null,
    };
    serveCards(
      { source: { kind: "library_item", id: ITEM, thread_id: null, source_retracted: true } },
      () => [
        servedCard(OTHER, "Osmosis", "Water", {
          evidence: { ...evidence, source_retracted: true },
        }),
        servedCard(FRESH, "Mitosis", "Division", { evidence }),
      ],
    );
    on("GET", `/v1/library/items/${ITEM}`, () =>
      json(200, { id: ITEM, kind: "bookmark", title: "A withdrawn study" }),
    );
    setup(Due, `/cards/${SET}`);
    const link = await screen.findByRole("link", { name: /A withdrawn study/ });
    expect(link.parentElement).toHaveTextContent("Retracted paper");
    // The set's source and the first card; the second says nothing.
    expect(screen.getAllByText("Retracted paper")).toHaveLength(2);
  });

  it("shows why and where from, and says which pages the set was made from", async () => {
    serveCards(
      {
        source: {
          kind: "library_item",
          id: ITEM,
          thread_id: null,
          first_page: 12,
          last_page: 20,
        },
      },
      () => [
        servedCard(OTHER, "Osmosis", "Water across a membrane", {
          explanation: "Water follows the solute.",
          evidence: {
            quote: "Water moves towards the solute.",
            page: 14,
            title: "Lecture 4",
            file: { kind: "library_item", id: ITEM },
          },
        }),
      ],
    );
    on("GET", `/v1/library/items/${ITEM}`, () =>
      json(200, { id: ITEM, kind: "upload", title: "Lecture 4", ingest_status: "ready" }),
    );
    setup(Due, `/cards/${SET}`);
    expect(await screen.findByText("Water follows the solute.")).toBeInTheDocument();
    expect(screen.getByText("Water moves towards the solute.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See page 14" }).getAttribute("href")).toMatch(
      /^\/read\/library\/.*page=14/,
    );
    expect(
      await screen.findByRole("link", { name: /Lecture 4.* · .*12.*20/u }),
    ).toBeInTheDocument();
  });

  it("edits a card, and removes one once confirmed", async () => {
    const user = userEvent.setup();
    let cards = [FIRST, SECOND];
    serveCards({ card_count: 2 }, () => cards);
    on("PUT", `/v1/card-sets/${SET}/cards/${OTHER}`, () => {
      const changed = { ...FIRST, answer: "Water, down its gradient" };
      cards = [changed, SECOND];
      return json(200, changed);
    });
    on("DELETE", `/v1/card-sets/${SET}/cards/${FRESH}`, () => {
      cards = cards.slice(0, 1);
      return new Response(null, { status: 204 });
    });
    setup(Due, `/cards/${SET}`);
    await user.click(await screen.findByRole("button", { name: "More for card 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit card" }));
    const dialog = await screen.findByRole("dialog");
    const answer = within(dialog).getByRole("textbox", { name: "Answer" });
    expect(answer).toHaveValue("Water across a membrane");
    await user.clear(answer);
    await user.type(answer, "Water, down its gradient");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(await screen.findByText("Water, down its gradient")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More for card 2" }));
    await user.click(await screen.findByRole("menuitem", { name: "Remove card" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Remove this card?" });
    expect(calls("DELETE", `/v1/card-sets/${SET}/cards/${FRESH}`)).toHaveLength(0);
    await user.click(within(confirm).getByRole("button", { name: "Remove card" }));
    await waitFor(() => expect(screen.queryByText("Division of the nucleus")).toBeNull());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Card removed" }));
    // The only card left goes with its set, never alone.
    await user.click(await screen.findByRole("button", { name: "More for card 1" }));
    await screen.findByRole("menuitem", { name: "Edit card" });
    expect(screen.queryByRole("menuitem", { name: "Remove card" })).toBeNull();
  });

  it("takes a card already gone for removed", async () => {
    const user = userEvent.setup();
    let cards = [FIRST, SECOND];
    serveCards({ card_count: 2 }, () => cards);
    on("DELETE", `/v1/card-sets/${SET}/cards/${FRESH}`, () => {
      cards = [FIRST];
      return json(404, { error: { code: "not_found", message: null } });
    });
    setup(Due, `/cards/${SET}`);
    await user.click(await screen.findByRole("button", { name: "More for card 2" }));
    await user.click(await screen.findByRole("menuitem", { name: "Remove card" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Remove this card?" });
    await user.click(within(confirm).getByRole("button", { name: "Remove card" }));
    await waitFor(() => expect(screen.queryByText("Division of the nucleus")).toBeNull());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Card removed" }));
  });

  it("gives focus to the search once the only term it matched is removed", async () => {
    const user = userEvent.setup();
    let cards = [FIRST, SECOND];
    serveCards({ kind: "terms", card_count: 2 }, () => cards);
    on("DELETE", `/v1/card-sets/${SET}/cards/${OTHER}`, () => {
      cards = [SECOND];
      return new Response(null, { status: 204 });
    });
    setup(Due, `/cards/${SET}`);
    const find = await screen.findByRole("searchbox", { name: "Find a term" });
    await user.type(find, "membrane");
    await waitFor(() => expect(terms()).toEqual(["Osmosis"]));
    await user.click(screen.getByRole("button", { name: "More for card 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Remove card" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Remove this card?" });
    await user.click(within(confirm).getByRole("button", { name: "Remove card" }));
    await waitFor(() => expect(terms()).toEqual([]));
    await waitFor(() => expect(find).toHaveFocus());
  });

  it("refuses two choices that would be marked as one answer, and says why a set refused", async () => {
    const user = userEvent.setup();
    serveCards({ kind: "quiz" }, () => [
      servedCard(OTHER, "Which parent carries both?", "B b", {
        kind: "multiple_choice",
        choices: ["B b", "B B"],
      }),
    ]);
    on("PUT", `/v1/card-sets/${SET}/cards/${OTHER}`, () =>
      json(422, { error: { code: "invalid_scope", message: null } }),
    );
    setup(Due, `/cards/${SET}`);
    await user.click(await screen.findByRole("button", { name: "More for card 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit card" }));
    const dialog = await screen.findByRole("dialog");
    const second = within(dialog).getByRole("textbox", { name: "Choice 2" });
    await user.clear(second);
    await user.type(second, "B  b");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(
      await within(dialog).findByText("Two choices say the same thing. Change one."),
    ).toBeInTheDocument();
    expect(calls("PUT", `/v1/card-sets/${SET}/cards/${OTHER}`)).toHaveLength(0);
    await user.clear(second);
    await user.type(second, "b b");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This set can’t take the card as it is.",
    );
  });

  it("adds a card to a set of flashcards, and offers none for a quiz", async () => {
    const user = userEvent.setup();
    let cards = [FIRST];
    serveCards({}, () => cards);
    on("POST", `/v1/card-sets/${SET}/cards`, () => {
      cards = [FIRST, SECOND];
      return json(201, SECOND);
    });
    setup(Due, `/cards/${SET}`);
    await user.click(await screen.findByRole("button", { name: "Add a card" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(await within(dialog).findByText("Write a question.")).toBeInTheDocument();
    expect(calls("POST", `/v1/card-sets/${SET}/cards`)).toHaveLength(0);
    await user.type(within(dialog).getByRole("textbox", { name: "Question" }), "Mitosis");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Answer" }),
      "Division of the nucleus",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(await screen.findByText("Division of the nucleus")).toBeInTheDocument();
    const [sent] = calls("POST", `/v1/card-sets/${SET}/cards`);
    expect(bodyOf(sent?.[1])).toEqual({
      kind: "flashcard",
      prompt: "Mitosis",
      answer: "Division of the nucleus",
    });
  });

  it("offers no card to add to a quiz", async () => {
    serveCards({ kind: "quiz" }, () => [FIRST]);
    setup(Due, `/cards/${SET}`);
    await screen.findByText("Water across a membrane");
    expect(screen.queryByRole("button", { name: "Add a card" })).toBeNull();
  });

  it("reads key terms as a glossary: in alphabetical order, and searched", async () => {
    const user = userEvent.setup();
    serveCards({ kind: "terms" }, () => [FIRST, SECOND]);
    setup(Due, `/cards/${SET}`);
    expect(await screen.findByRole("tab", { name: "Terms" })).toBeInTheDocument();
    await waitFor(() => expect(terms()).toEqual(["Mitosis", "Osmosis"]));
    const find = screen.getByRole("searchbox", { name: "Find a term" });
    await user.type(find, "membrane");
    await waitFor(() => expect(terms()).toEqual(["Osmosis"]));
    await user.clear(find);
    await user.type(find, "enzyme");
    expect(await screen.findByText("No term matches “⁨enzyme⁩”.")).toBeInTheDocument();
  });

  it("renames the set from its menu", async () => {
    const user = userEvent.setup();
    let title = "Cell biology";
    on("GET", `/v1/card-sets/${SET}`, () => json(200, cardSet({ title })));
    on("GET", `/v1/card-sets/${SET}/cards`, () => json(200, [FIRST]));
    on("PATCH", `/v1/card-sets/${SET}`, (_, init) => {
      expect(bodyOf(init)).toEqual({ title: "Cells" });
      title = "Cells";
      return json(200, cardSet({ title }));
    });
    setup(Due, `/cards/${SET}`);
    await user.click(await screen.findByRole("button", { name: "More for ⁨Cell biology⁩" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const dialog = await screen.findByRole("dialog", { name: "Rename set" });
    const field = within(dialog).getByRole("textbox");
    await user.clear(field);
    await user.type(field, "Cells");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("heading", { name: "Cells" })).toBeInTheDocument();
  });
});

describe("a card from a passage", () => {
  const FILE = { kind: "library" as const, id: ITEM, title: "Lecture 4" };
  const PASSAGE = { text: "Water moves towards the solute.", page: 14 };

  it("keeps the passage and its page, and goes into the set made from that file", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn<() => void>();
    on("GET", "/v1/card-sets", () =>
      json(200, [
        cardSet({ id: OTHER, title: "Statistics" }),
        cardSet({ source: { kind: "library_item", id: ITEM, thread_id: null } }),
      ]),
    );
    on("POST", `/v1/card-sets/${SET}/cards`, () =>
      json(201, servedCard(FRESH, "Osmosis?", PASSAGE.text)),
    );
    setup(() => <PassageCard file={FILE} passage={PASSAGE} onClose={onClose} />);
    const dialog = await screen.findByRole("dialog", { name: "Make a card" });
    expect(within(dialog).getByRole("textbox", { name: "Answer" })).toHaveValue(PASSAGE.text);
    expect(await within(dialog).findByText("Cell biology")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(await within(dialog).findByText("Write a question.")).toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox", { name: "Question" }), "Osmosis?");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(bodyOf(calls("POST", `/v1/card-sets/${SET}/cards`)[0]?.[1])).toEqual({
      kind: "flashcard",
      prompt: "Osmosis?",
      answer: PASSAGE.text,
      passage: { kind: "library_item", id: ITEM, page: 14, text: PASSAGE.text },
    });
  });

  it("offers no set that is full", async () => {
    on("GET", "/v1/card-sets", () =>
      json(200, [
        cardSet({ card_count: 500, source: { kind: "library_item", id: ITEM, thread_id: null } }),
      ]),
    );
    setup(() => <PassageCard file={FILE} passage={PASSAGE} onClose={vi.fn<() => void>()} />);
    const dialog = await screen.findByRole("dialog", { name: "Make a card" });
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Save card" })).toBeEnabled(),
    );
    expect(within(dialog).queryByText("Cell biology")).toBeNull();
    expect(within(dialog).getByText("A new set")).toBeInTheDocument();
  });

  it("starts a set titled after the file with none to add to, and keeps the words when refused", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn<() => void>();
    on("GET", "/v1/card-sets", () => json(200, []));
    on("POST", "/v1/card-sets", () =>
      json(422, { error: { code: "passage_not_in_file", message: null } }),
    );
    setup(() => <PassageCard file={FILE} passage={PASSAGE} onClose={onClose} />);
    const dialog = await screen.findByRole("dialog", { name: "Make a card" });
    await user.type(within(dialog).getByRole("textbox", { name: "Question" }), "Osmosis?");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "We couldn’t find these words in the file. Try selecting fewer words.",
    );
    expect(bodyOf(calls("POST", "/v1/card-sets")[0]?.[1])).toMatchObject({
      title: "Lecture 4",
      kind: "flashcards",
    });
    expect(within(dialog).getByRole("textbox", { name: "Question" })).toHaveValue("Osmosis?");
    expect(onClose).not.toHaveBeenCalled();
  });
});

function serveFile(pages: number | null) {
  on("GET", `/v1/library/items/${ITEM}`, () =>
    json(200, {
      id: ITEM,
      kind: "upload",
      title: "Lecture 4",
      ingest_status: "ready",
      page_count: pages,
    }),
  );
  on("POST", "/v1/card-sets/generate", () => json(201, cardSet({ id: FRESH })));
}

describe("NewSetScreen", () => {
  it("makes a set from only the pages chosen, once both are there and in order", async () => {
    const user = userEvent.setup();
    serveFile(30);
    setup(() => <NewSetScreen search={{ from: "library_item", id: ITEM }} />, "/cards/new");
    await user.click(await screen.findByRole("radio", { name: /Only some pages/u }));
    await user.click(screen.getByRole("button", { name: "Make set" }));
    expect(await screen.findByText("Enter a first and a last page.")).toBeInTheDocument();
    const first = screen.getByRole("spinbutton", { name: "First page" });
    await waitFor(() => expect(first).toHaveFocus());
    await user.type(first, "20");
    const last = screen.getByRole("spinbutton", { name: "Last page" });
    await user.type(last, "12");
    await user.click(screen.getByRole("button", { name: "Make set" }));
    expect(
      await screen.findByText("The last page can’t come before the first."),
    ).toBeInTheDocument();
    expect(calls("POST", "/v1/card-sets/generate")).toHaveLength(0);
    await user.clear(last);
    await user.type(last, "24");
    await user.click(screen.getByRole("radio", { name: /Key terms/u }));
    await user.click(screen.getByRole("button", { name: "Make set" }));
    await waitFor(() => expect(calls("POST", "/v1/card-sets/generate")).toHaveLength(1));
    expect(bodyOf(calls("POST", "/v1/card-sets/generate")[0]?.[1])).toEqual({
      source: "library_item",
      source_id: ITEM,
      kind: "terms",
      count: 10,
      page_from: 20,
      page_to: 24,
    });
  });

  it("starts from the section a link named, never past the file's end", async () => {
    const user = userEvent.setup();
    serveFile(30);
    setup(
      () => (
        <NewSetScreen
          search={{
            from: "library_item",
            id: ITEM,
            kind: "quiz",
            page_from: 25,
            page_to: 90,
            title: "Heat engines",
          }}
        />
      ),
      "/cards/new",
    );
    expect(await screen.findByRole("radio", { name: /Only some pages/u })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Make set" }));
    await waitFor(() => expect(calls("POST", "/v1/card-sets/generate")).toHaveLength(1));
    expect(bodyOf(calls("POST", "/v1/card-sets/generate")[0]?.[1])).toMatchObject({
      kind: "quiz",
      title: "Heat engines",
      page_from: 25,
      page_to: 30,
    });
  });

  it("keeps the pages a link named for a file whose pages were not counted", async () => {
    const user = userEvent.setup();
    serveFile(null);
    setup(
      () => <NewSetScreen search={{ from: "library_item", id: ITEM, page_from: 3, page_to: 9 }} />,
      "/cards/new",
    );
    expect(await screen.findByRole("radio", { name: /Only some pages/u })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Make set" }));
    await waitFor(() => expect(calls("POST", "/v1/card-sets/generate")).toHaveLength(1));
    expect(bodyOf(calls("POST", "/v1/card-sets/generate")[0]?.[1])).toMatchObject({
      page_from: 3,
      page_to: 9,
    });
  });

  it("offers no pages for a file whose pages were not counted", async () => {
    serveFile(null);
    setup(() => <NewSetScreen search={{ from: "library_item", id: ITEM }} />, "/cards/new");
    expect(await screen.findByText("Lecture 4")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Only some pages/u })).toBeNull();
  });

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
    expect(await screen.findByText(`For ${isolate("Cell biology · BIO 101")}`)).toBeVisible();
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

  it("says a source was retracted before a set is made from it, picked or linked", async () => {
    const withdrawn = { id: ITEM, kind: "bookmark", title: "Withdrawn", source_retracted: true };
    on("GET", "/v1/library/items", () =>
      json(200, [withdrawn, { id: OTHER, kind: "bookmark", title: "Standing" }]),
    );
    on("GET", `/v1/library/items/${ITEM}`, () => json(200, withdrawn));
    setup(() => <NewSetScreen search={{}} />, "/cards/new");
    expect(await screen.findByRole("radio", { name: "Withdrawn" })).toHaveAccessibleDescription(
      "Retracted paper",
    );
    expect(screen.getByRole("radio", { name: "Standing" })).not.toHaveAccessibleDescription();
    cleanup();
    setup(() => <NewSetScreen search={{ from: "library_item", id: ITEM }} />, "/cards/new");
    expect(await screen.findByText("Retracted paper")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();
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
