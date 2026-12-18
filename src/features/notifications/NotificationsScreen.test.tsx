import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { NOTIFICATIONS_KEY } from "./queries";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { NotificationsScreen } = await import("./NotificationsScreen");

const THREAD = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";

const RESULT = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
  category: "agent_task_result",
  payload: { task_id: "t-1", task: "Weekly reading", result_ref: "m-1", degraded: false },
  read_at: null,
  created_at: "2026-12-09T09:30:00Z",
  thread_id: THREAD,
};
const STREAK = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02",
  category: "streak_milestone",
  payload: { days: 7 },
  read_at: "2026-12-08T10:00:00Z",
  created_at: "2026-12-08T08:00:00Z",
  thread_id: null,
};
const UNKNOWN = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a03",
  category: "exam_reminder",
  payload: {},
  read_at: null,
  created_at: "2026-12-07T08:00:00Z",
  thread_id: null,
};

const fetchMock = vi.fn<typeof fetch>();
let listed: (url: string) => Response | Promise<Response>;
/** The instant the backend writes on the rows one mark-read request marks. */
const STAMP = "2026-12-09T10:00:00.123456Z";
let marked: () => Promise<Response>;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

/** The backend refusing a page of notifications. */
function refusal(): Response {
  return json(
    403,
    { error: { code: "forbidden", message: null } },
    { "X-Correlation-ID": "ref-456" },
  );
}

/** A page holding the one row this app can say. */
function streakPage(): Response {
  return json(200, [STREAK]);
}

function readCalls() {
  return fetchMock.mock.calls.filter(
    ([input, init]) => init?.method === "POST" && urlOf(input).endsWith("/v1/notifications/read"),
  );
}

/** How many times the second page was asked for. */
function secondPageCalls(): number {
  return fetchMock.mock.calls.filter(([input]) => urlOf(input).includes("cursor=c2")).length;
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
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
  vi.stubGlobal("ResizeObserver", StillObserver);
  listed = () => json(200, [RESULT, STREAK, UNKNOWN]);
  marked = () => Promise.resolve(json(200, { count: 0, read_at: STAMP }));
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    if (init?.method === "GET" && url.includes("/v1/notifications?")) {
      return Promise.resolve(listed(url));
    }
    if (init?.method === "POST" && url.endsWith("/v1/notifications/read")) {
      return marked();
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree: createRootRoute({ component: NotificationsScreen }),
    history: createMemoryHistory({ initialEntries: ["/notifications"] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return { queryClient };
}

describe("NotificationsScreen", () => {
  it("lists what it can say, newest first, marks it read once and keeps New for the visit", async () => {
    setup();
    const list = await screen.findByRole("list", { name: "Your notifications" });
    const items = within(list).getAllByRole("listitem");
    // The category this app does not know is left out (N5).
    expect(items).toHaveLength(2);

    const link = within(items[0]!).getByRole("link");
    expect(link).toHaveAttribute("href", `/chat/${THREAD}`);
    expect(link).toHaveTextContent("Your task has a new result");
    expect(within(items[0]!).getByText("New")).toBeInTheDocument();

    // A streak leads to the Dashboard (N4, amended by 33-dashboard.md), and a read row has no badge.
    expect(within(items[1]!).getByRole("link")).toHaveAttribute("href", "/dashboard");
    expect(within(items[1]!).getByText("7 days in a row")).toBeInTheDocument();
    expect(within(items[1]!).queryByText("New")).toBeNull();

    // Seen is read: one request, through the newest row (N2).
    await waitFor(() => expect(readCalls()).toHaveLength(1));
    const body = readCalls()[0]?.[1]?.body;
    expect(typeof body === "string" ? JSON.parse(body) : null).toEqual({ through: RESULT.id });
    // The badge stays for the visit after the row is read.
    expect(within(items[0]!).getByText("New")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Choose what you’re notified about/u }),
    ).toHaveAttribute("href", "/settings#notifications");
  });

  it("tries a refused mark-read once, and not again while the tab stays", async () => {
    marked = () =>
      new Promise((resolve) => {
        setTimeout(() => resolve(json(404, { error: { code: "not_found", message: null } })), 50);
      });
    setup();
    await screen.findByText("Your task has a new result");
    await waitFor(() => expect(readCalls()).toHaveLength(1));
    // Long enough for a loop to have sent several more.
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(readCalls()).toHaveLength(1);
  });

  it("keeps New on a later page's rows this visit marked", async () => {
    const OLDER = {
      ...STREAK,
      id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a04",
      payload: { days: 30 },
      created_at: "2026-12-01T08:00:00Z",
      // Marked by this visit's request, before its page was drawn.
      read_at: STAMP,
    };
    const OLDEST = {
      ...STREAK,
      id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a05",
      payload: { days: 100 },
      created_at: "2026-11-01T08:00:00Z",
      read_at: "2026-11-02T08:00:00Z",
    };
    // The second page holds a row this visit's request marked (its instant is the request's), whether
    // it is drawn before the request answers or after.
    listed = (url) =>
      url.includes("cursor=c2")
        ? json(200, [OLDER, OLDEST])
        : json(200, [RESULT], { "X-Next-Cursor": "c2" });
    setup();
    await waitFor(() => expect(readCalls()).toHaveLength(1));
    const older = (await screen.findByText("30 days in a row")).closest("li");
    expect(older).not.toBeNull();
    expect(within(older!).getByText("New")).toBeInTheDocument();
    const oldest = screen.getByText("100 days in a row").closest("li");
    expect(within(oldest!).queryByText("New")).toBeNull();
  });

  it("does not mark read when nothing is new", async () => {
    listed = () => json(200, [STREAK]);
    setup();
    await screen.findByText("7 days in a row");
    // Give a mark-read request the chance to be made before checking it was not.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(readCalls()).toHaveLength(0);
  });

  it("says when there is nothing yet, with Eulen and the way to choose what arrives", async () => {
    listed = () => json(200, []);
    setup();
    expect(await screen.findByRole("heading", { name: "Nothing yet" })).toBeInTheDocument();
    const character = document.querySelector(".eulen-character");
    expect(character).toHaveAttribute("data-state", "idle");
    expect(character).toHaveAttribute("data-size", "large");
    expect(character).toHaveAttribute("aria-hidden", "true");
    // The one way on is the empty view's own action, not a second link left floating above it.
    const links = screen.getAllByRole("link", { name: /Choose what you’re notified about/u });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/settings#notifications");
    expect(document.querySelector(".eulen-notifications-toolbar")).toBeNull();
  });

  it("is never left blank while it reads past rows it cannot say, and ends in Nothing yet", async () => {
    const later = Promise.withResolvers<Response>();
    listed = (url) =>
      url.includes("cursor=c2") ? later.promise : json(200, [UNKNOWN], { "X-Next-Cursor": "c2" });
    setup();
    // The first page has nothing this app can say and a second follows: held places, not an empty list.
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => urlOf(input).includes("cursor=c2"))).toBe(true),
    );
    expect(document.querySelector(".eulen-placeholder")).not.toBeNull();
    expect(screen.queryByRole("list", { name: "Your notifications" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Nothing yet" })).toBeNull();
    later.resolve(json(200, []));
    expect(await screen.findByRole("heading", { name: "Nothing yet" })).toBeInTheDocument();
  });

  it("goes on to the first row it can say, past the ones it cannot", async () => {
    listed = (url) =>
      url.includes("cursor=c2")
        ? json(200, [STREAK])
        : json(200, [UNKNOWN], { "X-Next-Cursor": "c2" });
    setup();
    expect(await screen.findByText("7 days in a row")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nothing yet" })).toBeNull();
  });

  it("says when it cannot read on past rows it cannot say, and reads on when asked again", async () => {
    let second = refusal;
    listed = (url) =>
      url.includes("cursor=c2") ? second() : json(200, [UNKNOWN], { "X-Next-Cursor": "c2" });
    setup();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn’t load your notifications");
    expect(alert).toHaveTextContent("ref-456");
    expect(screen.queryByRole("heading", { name: "Nothing yet" })).toBeNull();
    second = streakPage;
    within(alert).getByRole("button", { name: "Try again" }).click();
    expect(await screen.findByText("7 days in a row")).toBeInTheDocument();
  });

  it("shows it is reading on again while Try again is under way, and the failure stays until it ends", async () => {
    // Nothing marks rows read here: the only change to the list is the retry itself.
    marked = () => new Promise<Response>(() => undefined);
    let second: () => Response | Promise<Response> = refusal;
    listed = (url) =>
      url.includes("cursor=c2") ? second() : json(200, [UNKNOWN], { "X-Next-Cursor": "c2" });
    setup();
    const alert = await screen.findByRole("alert");
    const later = Promise.withResolvers<Response>();
    second = () => later.promise;
    within(alert).getByRole("button", { name: "Try again" }).click();
    // The request is held open: the button says it is working (and ignores a second press), not the same alert unchanged.
    await waitFor(() =>
      expect(
        within(screen.getByRole("alert")).getByRole("button", { name: /Try again/u }),
      ).toHaveAttribute("aria-busy", "true"),
    );
    later.resolve(streakPage());
    expect(await screen.findByText("7 days in a row")).toBeInTheDocument();
  });

  it("asks again, with nobody pressing anything, when a write to the list wipes the failure", async () => {
    marked = () => new Promise<Response>(() => undefined);
    let second = refusal;
    listed = (url) =>
      url.includes("cursor=c2") ? second() : json(200, [UNKNOWN], { "X-Next-Cursor": "c2" });
    const { queryClient } = setup();
    await screen.findByRole("alert");
    expect(secondPageCalls()).toBe(1);
    // Rows marked read are written into the list from elsewhere, and that clears the failure it holds.
    second = streakPage;
    queryClient.setQueryData(NOTIFICATIONS_KEY, (data: unknown) => data);
    expect(await screen.findByText("7 days in a row")).toBeInTheDocument();
    expect(secondPageCalls()).toBe(2);
  });

  it("says a failure in place with its reference, and tries again", async () => {
    listed = () =>
      json(403, { error: { code: "forbidden", message: null } }, { "X-Correlation-ID": "ref-123" });
    setup();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn’t load your notifications");
    expect(alert).toHaveTextContent("ref-123");
    listed = () => json(200, [STREAK]);
    within(alert).getByRole("button", { name: "Try again" }).click();
    expect(await screen.findByText("7 days in a row")).toBeInTheDocument();
  });
});
