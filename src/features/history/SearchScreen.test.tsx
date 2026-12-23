import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { CAPABILITIES_KEY } from "../capabilities";
import { capabilitiesSchema } from "../capabilities/api";
import { validateHistorySearch } from "./search";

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

const { SearchScreen } = await import("./SearchScreen");

const ME = "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f";
const LIVE = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const PUT_AWAY = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5e";

function capabilities(tasks: boolean) {
  const matrix = {
    reasoning_levels: ["low"],
    deep_research: "full",
    council: true,
    agent_tasks: tasks,
    study_groups: true,
    study_group_membership: true,
    dashboard: "full",
    writer: "high_throughput",
  };
  return capabilitiesSchema.parse({
    tier: "max",
    held_tier: "max",
    status: "active",
    dormant: false,
    capabilities: matrix,
    reasoning: { levels: ["low"], default: "low" },
    tiers: { max: matrix },
    plans: [],
    default_interval: "year",
  });
}

function thread(overrides: Record<string, unknown> = {}) {
  return {
    id: LIVE,
    title: "Krebs cycle",
    creator_user_id: ME,
    study_group_id: null,
    archived_at: null as string | null,
    created_at: "2026-12-01T09:00:00Z",
    last_activity_at: "2026-12-02T09:00:00Z",
    ...overrides,
  };
}

/** What else the student has that matches, by the path that lists it. */
let others: Record<string, unknown> = {};

/** The student's threads as the backend holds them: archiving and bringing back change one. */
let threads: ReturnType<typeof thread>[] = [];

const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function writes() {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === "DELETE" || init?.method === "POST")
    .map(([input, init]) => `${init?.method ?? ""} ${new URL(urlOf(input)).pathname}`);
}

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

/** jsdom has no ResizeObserver: nothing is laid out, so nothing ever resizes. */
class StillObserver {
  observe(): void {
    // Nothing resizes in jsdom.
  }
  unobserve(): void {
    // Nothing was observed.
  }
  disconnect(): void {
    // Nothing was observed.
  }
}

beforeEach(() => {
  // jsdom lays nothing out: the page gets a view's size, so the virtualizer draws what is in it.
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(76);
  vi.stubGlobal("ResizeObserver", StillObserver);
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  threads = [
    thread(),
    thread({ id: PUT_AWAY, title: "Krebs revision", archived_at: "2026-12-03T09:00:00Z" }),
  ];
  others = { "/v1/library/items": [], "/v1/documents": [], "/v1/card-sets": [] };
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input));
    const method = init?.method ?? "GET";
    if (method === "GET" && url.pathname in others) {
      const answer = others[url.pathname];
      return Promise.resolve(answer === null ? json({ error: {} }, 422) : json(answer));
    }
    if (method === "GET" && url.pathname === "/v1/threads/search") {
      return Promise.resolve(
        json({
          results: threads.map((each) => ({ thread: each, title_highlights: [], message: null })),
          next_cursor: null,
        }),
      );
    }
    const id = url.pathname.split("/")[3] ?? "";
    if (method === "DELETE" && url.pathname === `/v1/threads/${id}`) {
      threads = threads.map((each) =>
        each.id === id ? { ...each, archived_at: "2026-12-16T09:00:00Z" } : each,
      );
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (method === "POST" && url.pathname === `/v1/threads/${id}/restore`) {
      threads = threads.map((each) => (each.id === id ? { ...each, archived_at: null } : each));
      return Promise.resolve(json(threads.find((each) => each.id === id)));
    }
    return Promise.resolve(json({ error: { code: "not_found", message: null } }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toast.mockClear();
  setDeviceLocale("en");
});

function setup({
  tasks = true,
  locale = "en",
  path = "/search?q=krebs",
}: { tasks?: boolean; locale?: "en" | "ar"; path?: string } = {}) {
  // The feature's own words follow the interface's language, as the app's do.
  setDeviceLocale(locale);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const queryClient = createQueryClient();
  queryClient.setQueryData(CAPABILITIES_KEY, capabilities(tasks));
  // The page reads its search from its own route (`/_app/search`), so the tree has that route.
  const root = createRootRoute({ component: Outlet });
  const app = createRoute({ getParentRoute: () => root, id: "_app", component: Outlet });
  const search = createRoute({
    getParentRoute: () => app,
    path: "search",
    validateSearch: validateHistorySearch,
    component: SearchScreen,
  });
  const router = createRouter({
    routeTree: root.addChildren([app.addChildren([search])]),
    history: createMemoryHistory({ initialEntries: [path] }),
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

async function found() {
  const list = await screen.findByRole("list", { name: "Conversations found" });
  return within(list).getAllByRole("listitem");
}

describe("the search results' row actions", () => {
  it("gives a live conversation its menu and an archived one Bring back, beside the link", async () => {
    const user = userEvent.setup();
    setup();
    const [live, archived] = await found();
    const menu = within(live!).getByRole("button", { name: "More options for Krebs cycle" });
    expect(within(live!).getByRole("link")).not.toContainElement(menu);
    await user.click(menu);
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Make this a task",
      "Archive",
    ]);

    const bring = within(archived!).getByRole("button", { name: "Bring back Krebs revision" });
    expect(within(archived!).getByRole("link")).not.toContainElement(bring);
  });

  it("offers no task where the plan has none", async () => {
    const user = userEvent.setup();
    setup({ tasks: false });
    const [live] = await found();
    await user.click(within(live!).getByRole("button", { name: "More options for Krebs cycle" }));
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Archive",
    ]);
  });

  it("archives from the row with Undo, marks the row archived and keeps focus on it", async () => {
    const user = userEvent.setup();
    setup();
    const [live] = await found();
    await user.click(within(live!).getByRole("button", { name: "More options for Krebs cycle" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));

    await waitFor(() => expect(writes()).toEqual([`DELETE /v1/threads/${LIVE}`]));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Bring back Krebs cycle" })).toBeInTheDocument(),
    );
    const [row] = await found();
    expect(within(row!).getByText("Archived")).toBeInTheDocument();
    expect(within(row!).queryByRole("button", { name: /More options/u })).toBeNull();
    const archivedToast = toast.mock.calls.at(-1)?.[0];
    expect(archivedToast).toMatchObject({
      title: "Conversation archived",
      action: { label: "Undo" },
    });
    // Its menu left with the change: focus is on the row's link, not on the page.
    await waitFor(() => expect(within(row!).getByRole("link")).toHaveFocus());
  });

  it("brings an archived conversation back from the row, and its menu returns", async () => {
    const user = userEvent.setup();
    setup();
    const [, archived] = await found();
    await user.click(within(archived!).getByRole("button", { name: "Bring back Krebs revision" }));
    await waitFor(() => expect(writes()).toEqual([`POST /v1/threads/${PUT_AWAY}/restore`]));
    expect(
      await screen.findByRole("button", { name: "More options for Krebs revision" }),
    ).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Conversation brought back" }),
    );
    const [, row] = await found();
    expect(within(row!).queryByText("Archived")).toBeNull();
    await waitFor(() => expect(within(row!).getByRole("link")).toHaveFocus());
  });

  it("hands the conversation to a new task", async () => {
    const user = userEvent.setup();
    const { router } = setup();
    const [live] = await found();
    await user.click(within(live!).getByRole("button", { name: "More options for Krebs cycle" }));
    await user.click(await screen.findByRole("menuitem", { name: "Make this a task" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/tasks/new"));
    expect(router.state.location.search).toMatchObject({ thread: LIVE });
  });

  it("names the row's actions in Arabic", async () => {
    setup({ locale: "ar" });
    const list = await screen.findByRole("list", { name: "المحادثات التي عُثر عليها" });
    expect(
      within(list).getByRole("button", { name: "مزيد من الخيارات: Krebs cycle" }),
    ).toBeInTheDocument();
    expect(within(list).getByRole("button", { name: "إعادة Krebs revision" })).toBeInTheDocument();
  });
});

const SET = "5f0f6a34-7d1c-4a52-9a34-0a4c9f3f9b01";
const fileNamed = (index: number) => ({
  id: `5f0f6a34-7d1c-4a52-9a34-0a4c9f3f9c0${String(index)}`,
  kind: "upload",
  title: `Krebs notes ${String(index)}`,
  created_at: "2026-12-01T09:00:00Z",
});

describe("what a search finds besides conversations", () => {
  it("lists each kind under its name, the rest a press away, and asks for the same words", async () => {
    const user = userEvent.setup();
    others["/v1/library/items"] = [1, 2, 3, 4].map(fileNamed);
    others["/v1/card-sets"] = [
      {
        id: SET,
        title: "Krebs cards",
        kind: "flashcards",
        created_by: "student",
        created_at: "2026-12-01T09:00:00Z",
        card_count: 12,
        due_count: 0,
        new_count: 12,
      },
    ];
    const { router } = setup();
    const files = await screen.findByRole("list", { name: "Library" });
    expect(within(files).getAllByRole("listitem")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(within(files).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Documents" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Conversations" })).toBeVisible();
    const asked = fetchMock.mock.calls.map(([input]) => new URL(urlOf(input)));
    for (const path of Object.keys(others)) {
      const url = asked.find((each) => each.pathname === path);
      expect([url?.searchParams.get("query"), url?.searchParams.get("q")]).toContain("krebs");
    }
    const sets = screen.getByRole("list", { name: "Flashcards and quizzes" });
    expect(within(sets).getByText("12 cards")).toBeVisible();
    await user.click(within(sets).getByRole("link", { name: /Krebs cards/u }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/cards/${SET}`));
  });

  it("does not say nothing matches while something does, or while a kind could not be searched", async () => {
    threads = [];
    others["/v1/library/items"] = [fileNamed(1)];
    others["/v1/documents"] = null;
    setup();
    expect(await screen.findByRole("link", { name: /Krebs notes 1/u })).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t search your documents.");
    expect(screen.queryByRole("heading", { name: "Nothing matches" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Conversations" })).toBeNull();
  });
});

/** Eulen above an empty view: large, ready, and drawn for the eye alone. */
function expectEulen() {
  const character = document.querySelector(".eulen-character");
  expect(character).toHaveAttribute("data-state", "idle");
  expect(character).toHaveAttribute("data-size", "large");
  expect(character).toHaveAttribute("aria-hidden", "true");
}

describe("the search screen's empty views", () => {
  it("shows Eulen before anything is searched for", async () => {
    setup({ path: "/search" });
    expect(
      await screen.findByRole("heading", { name: "Find anything you’ve worked on" }),
    ).toBeVisible();
    expectEulen();
  });

  it("shows Eulen when nothing matches, with what to try", async () => {
    threads = [];
    setup();
    expect(await screen.findByRole("heading", { name: "Nothing matches" })).toBeVisible();
    expect(screen.getByText("Try other words, or fewer of them.")).toBeVisible();
    expectEulen();
  });

  it("is the same in Arabic", async () => {
    threads = [];
    setup({ locale: "ar" });
    expect(await screen.findByRole("heading", { name: "لا شيء يطابق بحثك" })).toBeVisible();
    expectEulen();
  });
});
