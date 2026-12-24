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
import { isolate } from "../../lib/i18n/isolate";
import type { Me } from "../preferences";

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

const { GroupsScreen } = await import("./GroupsScreen");
const { ME_KEY } = await import("../preferences");

const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: null,
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: false,
  reduce_motion: true,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: "Asia/Amman",
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const OWNED = "3c2b1a0f-9e8d-4c7b-8a69-5f4e3d2c1b0a";
const JOINED = "3c2b1a0f-9e8d-4c7b-8a69-5f4e3d2c1b0b";
const OTHER_OWNER = "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e60";

function group(overrides: Record<string, unknown> = {}) {
  return {
    id: OWNED,
    name: "Biology 101",
    owner_user_id: ME.id,
    role: "owner",
    open_reports: 0,
    members_may_steer_others: false,
    ...overrides,
  };
}

/** The groups as the backend holds them: leaving or deleting takes one away. */
let groups: ReturnType<typeof group>[] = [];
/** A test may refuse the next write. */
let refuse = false;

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

function deletes() {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === "DELETE")
    .map(([input]) => new URL(urlOf(input)).pathname);
}

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  refuse = false;
  groups = [
    group(),
    group({ id: JOINED, name: "Statistics", owner_user_id: OTHER_OWNER, role: "contributor" }),
  ];
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input));
    const method = init?.method ?? "GET";
    if (method === "GET" && url.pathname === "/v1/study-groups") {
      return Promise.resolve(json(groups));
    }
    if (method === "DELETE" && url.pathname.startsWith("/v1/study-groups/")) {
      if (refuse) {
        return Promise.resolve(json({ error: { code: "internal", message: null } }, 500));
      }
      const id = url.pathname.split("/")[3];
      groups = groups.filter((each) => each.id !== id);
      return Promise.resolve(new Response(null, { status: 204 }));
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
});

function setup(locale: "en" | "ar" = "en") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, ME);
  const router = createRouter({
    routeTree: createRootRoute({ component: GroupsScreen }),
    history: createMemoryHistory({ initialEntries: ["/groups"] }),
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

async function rows() {
  await screen.findByRole("link", { name: "Biology 101" });
  return screen.getAllByRole("listitem");
}

describe("the study groups list's row menu", () => {
  it("offers its owner Delete group and everyone else Leave group, beside the group's link", async () => {
    const user = userEvent.setup();
    setup();
    const [owned, joined] = await rows();
    const menu = within(owned!).getByRole("button", { name: /^More options for .Biology 101.$/ });
    expect(within(owned!).getByRole("link")).not.toContainElement(menu);
    await user.click(menu);
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Delete group",
    ]);
    await user.keyboard("{Escape}");

    await user.click(
      within(joined!).getByRole("button", { name: /^More options for .Statistics.$/ }),
    );
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Leave group",
    ]);
  });

  it("deletes a group only once confirmed, then the list drops it and focus goes to the next", async () => {
    const user = userEvent.setup();
    const { router } = setup();
    const [owned] = await rows();
    await user.click(
      within(owned!).getByRole("button", { name: /^More options for .Biology 101.$/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Delete group" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(`Delete ${isolate("Biology 101")}?`);
    expect(deletes()).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Delete group" }));

    await waitFor(() => expect(deletes()).toEqual([`/v1/study-groups/${OWNED}`]));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Biology 101" })).toBeNull());
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: `${isolate("Biology 101")} was deleted.` }),
    );
    expect(router.state.location.pathname).toBe("/groups");
    await waitFor(() => expect(screen.getByRole("link", { name: "Statistics" })).toHaveFocus());
  });

  it("leaves a group once confirmed, and the emptied list hands focus to its heading", async () => {
    const user = userEvent.setup();
    groups = [
      group({ id: JOINED, name: "Statistics", owner_user_id: OTHER_OWNER, role: "reader" }),
    ];
    setup();
    await user.click(
      await screen.findByRole("button", { name: /^More options for .Statistics.$/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Leave group" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(`Leave ${isolate("Statistics")}?`);
    await user.click(within(dialog).getByRole("button", { name: "Leave group" }));

    await waitFor(() => expect(deletes()).toEqual([`/v1/study-groups/${JOINED}/members/${ME.id}`]));
    expect(await screen.findByRole("heading", { name: "No study groups yet" })).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: `You left ${isolate("Statistics")}.` }),
    );
    await waitFor(() => expect(screen.getByRole("heading", { name: "Your groups" })).toHaveFocus());
  });

  it("keeps the group and the confirmation when the backend refuses, and says so", async () => {
    // The refusal is one the client tries again, waiting a random share of its backoff (up to 1.2 s
    // in all) before it gives up; none, here, so the answer is not awaited past the test's patience.
    vi.spyOn(Math, "random").mockReturnValue(0);
    const user = userEvent.setup();
    refuse = true;
    setup();
    const [owned] = await rows();
    await user.click(
      within(owned!).getByRole("button", { name: /^More options for .Biology 101.$/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Delete group" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete group" }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "The group wasn't deleted" }),
      ),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Biology 101", hidden: true })).toBeInTheDocument();
  });

  it("names the menu and its action in Arabic", async () => {
    const user = userEvent.setup();
    setup("ar");
    await user.click(
      await screen.findByRole("button", { name: /^مزيد من الخيارات: .Biology 101.$/ }),
    );
    expect(await screen.findByRole("menuitem", { name: "حذف المجموعة" })).toBeInTheDocument();
  });
});

describe("the study groups list with no group yet", () => {
  it("shows Eulen, ready, as every screen with nothing in it yet does", async () => {
    groups = [];
    setup();
    expect(await screen.findByRole("heading", { name: "No study groups yet" })).toBeVisible();
    expect(
      screen.getByText("Groups are invite-only: ask a group's owner to send you a link."),
    ).toBeVisible();
    const character = document.querySelector(".eulen-character");
    expect(character).toHaveAttribute("data-state", "idle");
    expect(character).toHaveAttribute("data-size", "large");
    expect(character).toHaveAttribute("aria-hidden", "true");
  });

  it("is the same view in Arabic", async () => {
    groups = [];
    setup("ar");
    expect(await screen.findByRole("heading", { name: "لا توجد مجموعات دراسة بعد" })).toBeVisible();
    expect(document.querySelector(".eulen-character")).toHaveAttribute("data-size", "large");
  });
});
