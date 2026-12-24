import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { GroupRole } from "./api";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
vi.mock("../../components/toast/toast", () => ({ toast: vi.fn<() => void>() }));

const { SharedCardSets } = await import("./SharedCardSets");

const GROUP = "3c2b1a0f-9e8d-4c7b-8a69-5f4e3d2c1b0a";
const ME = "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f";
const OTHER = "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e60";
const MINE = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const THEIRS = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02";
const COPY = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a03";
const PATH = `/v1/study-groups/${GROUP}/card-sets`;

const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sent(method: string) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([input]) => new URL(input instanceof Request ? input.url : String(input)).pathname);
}

const shared = (id: string, title: string, by: string) => ({
  card_set_id: id,
  title,
  kind: "quiz",
  card_count: 2,
  shared_by_user_id: by,
  shared_at: "2026-12-23T09:00:00Z",
});

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

let sets: ReturnType<typeof shared>[] = [];

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  sets = [shared(MINE, "Waves", ME), shared(THEIRS, "Optics", OTHER)];
  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? "GET";
    if (method === "GET" && pathname === PATH) {
      return Promise.resolve(json({ card_sets: sets, next_cursor: null }));
    }
    if (method === "GET" && pathname === `${PATH}/${THEIRS}/cards`) {
      return Promise.resolve(
        json([
          {
            id: COPY,
            kind: "flashcard",
            prompt: "What bends light?",
            answer: "A lens",
            choices: null,
            explanation: null,
          },
        ]),
      );
    }
    if (method === "POST") return Promise.resolve(json({ card_set_id: COPY }, 201));
    if (method === "DELETE") {
      sets = sets.filter((set) => !pathname.endsWith(set.card_set_id));
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return Promise.resolve(json({ error: { code: "not_found", message: null } }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function setup(role: GroupRole) {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  queryClient.setQueryData(["me"], { id: ME, timezone: null });
  const group = {
    id: GROUP,
    name: "Physics",
    owner_user_id: OTHER,
    role,
    open_reports: null,
    members_may_steer_others: false,
  };
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <SharedCardSets group={group} members={[]} />,
    }),
    history: createMemoryHistory({ initialEntries: ["/groups"] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return { router };
}

describe("a group's shared cards", () => {
  it("offers a copy of someone else's set, and stopping one's own", async () => {
    setup("contributor");
    const [mine, theirs] = await screen.findAllByRole("listitem");
    expect(within(mine!).getByRole("link", { name: "Waves" })).toHaveAttribute(
      "href",
      `/cards/${MINE}`,
    );
    expect(mine).toHaveTextContent("Quiz · 2 cards · Shared by");
    expect(within(mine!).queryByRole("button", { name: /^Add to my cards/ })).toBeNull();
    expect(within(mine!).getByRole("button", { name: /^Stop sharing/ })).toBeVisible();
    expect(within(theirs!).getByRole("button", { name: /^Add to my cards/ })).toBeVisible();
    expect(within(theirs!).queryByRole("button", { name: /^Stop sharing/ })).toBeNull();
  });

  it("shows a set's cards, and adds one copy the student is taken to", async () => {
    const user = userEvent.setup();
    const { router } = setup("reader");
    await user.click(await screen.findByRole("button", { name: "Optics" }));
    const dialog = await screen.findByRole("dialog", { name: "Optics" });
    expect(await within(dialog).findByText("What bends light?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /^Add to my cards/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/cards/${COPY}`));
    expect(sent("POST")).toEqual([`${PATH}/${THEIRS}/copy`]);
  });

  it("says when the next page did not load, and tries again", async () => {
    const [first, second] = sets;
    const answer = fetchMock.getMockImplementation();
    let refused = false;
    fetchMock.mockImplementation((input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.pathname !== PATH)
        return answer?.(input, init) ?? Promise.reject(new Error("unanswered"));
      if (!url.searchParams.has("cursor")) {
        return Promise.resolve(json({ card_sets: [first], next_cursor: "more" }));
      }
      if (refused) return Promise.resolve(json({ card_sets: [second], next_cursor: null }));
      refused = true;
      return Promise.resolve(json({ error: { code: "not_available", message: null } }, 400));
    });
    setup("reader");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t load more.");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Optics")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lets the owner stop anyone's, only once confirmed", async () => {
    const user = userEvent.setup();
    setup("owner");
    const row = (await screen.findAllByRole("listitem"))[1]!;
    await user.click(within(row).getByRole("button", { name: /^Stop sharing/ }));
    const dialog = await screen.findByRole("alertdialog");
    expect(sent("DELETE")).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Stop sharing" }));
    await waitFor(() => expect(sent("DELETE")).toEqual([`${PATH}/${THEIRS}`]));
    await waitFor(() => expect(screen.queryByText("Optics")).toBeNull());
    expect(screen.getByRole("link", { name: "Waves" })).toBeInTheDocument();
  });
});
