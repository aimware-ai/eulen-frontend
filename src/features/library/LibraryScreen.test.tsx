import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "../../components/toast/Toaster";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { DraftsProvider } from "../drafts";
import type { Me } from "../preferences/api";
import { ME_KEY } from "../preferences/usePreferences";
import { LibraryScreen } from "./LibraryScreen";
import { validateLibrarySearch } from "./search";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
vi.mock("../../lib/auth", () => ({
  useAuth: () => ({ onSignOut: () => () => undefined }),
  useSession: () => ({ status: "signed_in", userId: "user" }),
}));

const UNIVERSITY = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e60",
  name_en: "Northfield University",
  name_ar: "جامعة نورثفيلد",
};
const CELLS = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e70",
  code: "BIO 101",
  name_en: "Cell biology",
  name_ar: "علم الخلية",
  university: UNIVERSITY,
  withdrawn: false,
};
const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: { id: UNIVERSITY.id, name: UNIVERSITY.name_en },
  major: { id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e80", name: "Biology" },
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const item = (n: number, course_ids: string[] = []) => ({
  id: `7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4ea${String(n)}`,
  kind: "upload",
  title: `Lecture ${String(n)}`,
  mime: "audio/mpeg",
  ingest_status: "ready",
  created_at: "2026-12-01T09:00:00Z",
  course_ids,
});

interface Sent {
  method: string;
  url: URL;
}
let sent: Sent[] = [];
let answers: Record<string, unknown> = {};

const did = (method: string, path: string) =>
  sent.filter((each) => each.method === method && each.url.pathname === path);

class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}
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
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
  vi.stubGlobal("ResizeObserver", StillObserver);
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  sent = [];
  answers = {
    "GET /v1/library/items": [item(1), item(2, [CELLS.id]), item(3)],
    "GET /v1/library/tags": [],
    "GET /v1/course-activity": [],
    "GET /v1/courses/mine": [{ course: CELLS, year: 1, semester: 1, kind: "required" }],
    [`GET /v1/courses/${CELLS.id}`]: CELLS,
  };
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init?.method ?? "GET";
    sent.push({ method, url });
    const answer = answers[`${method} ${url.pathname}`];
    return Promise.resolve(
      answer === undefined
        ? Response.json({ error: { code: "not_found", message: null } }, { status: 404 })
        : Response.json(answer),
    );
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(path = "/library") {
  setDeviceLocale("en");
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, ME);
  const root = createRootRoute({ component: Outlet });
  const app = createRoute({ getParentRoute: () => root, id: "_app", component: Outlet });
  const library = createRoute({
    getParentRoute: () => app,
    path: "library/",
    validateSearch: validateLibrarySearch,
    component: LibraryScreen,
  });
  const router = createRouter({
    routeTree: root.addChildren([app.addChildren([library])]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <DraftsProvider userId="user">
          <RouterProvider router={router} />
          <Toaster />
        </DraftsProvider>
      </ApiProvider>
    </I18nProvider>,
  );
  return { router };
}

describe("the Library's list", () => {
  it("narrows to a course and to recordings, as the address says", async () => {
    setup(`/library?course=${CELLS.id}&kind=recordings`);
    await screen.findByText("Lecture 1");
    const asked = did("GET", "/v1/library/items").at(-1)?.url.searchParams;
    expect(asked?.get("course_id")).toBe(CELLS.id);
    expect(asked?.get("recordings")).toBe("true");
    expect(asked?.getAll("kind")).toEqual(["upload"]);
  });

  it("says which saved papers were retracted, and nothing of the others", async () => {
    answers["GET /v1/library/items"] = [{ ...item(1), source_retracted: true }, item(2)];
    setup();
    const [first, second] = await screen.findAllByRole("listitem");
    expect(first).toHaveTextContent("Retracted paper");
    expect(second).not.toHaveTextContent("Retracted paper");
  });

  it("adds what is selected to a course at once, and undoes only what it added", async () => {
    for (const n of [1, 3]) {
      const path = `/v1/library/items/${item(n).id}/courses/${CELLS.id}`;
      answers[`PUT ${path}`] = item(n, [CELLS.id]);
      answers[`DELETE ${path}`] = item(n);
    }
    setup();
    await screen.findByText("Lecture 1");
    await userEvent.click(screen.getByRole("button", { name: "Select" }));
    await userEvent.click(screen.getByRole("button", { name: "Select all shown" }));
    await userEvent.click(screen.getByRole("button", { name: "Add to a course" }));
    const picker = await screen.findByRole("dialog", { name: /3 items/ });
    await userEvent.click(await within(picker).findByRole("radio", { name: /Cell biology/ }));
    await userEvent.click(within(picker).getByRole("button", { name: "Add" }));
    expect(await screen.findByText(/^Added 2 items to .*Cell biology/)).toBeVisible();
    // The second was in it already: neither added nor, on Undo, taken out.
    expect(sent.filter((each) => each.method === "PUT")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(sent.filter((each) => each.method === "DELETE")).toHaveLength(2));
    expect(did("DELETE", `/v1/library/items/${item(2).id}/courses/${CELLS.id}`)).toEqual([]);
  });

  it("brings back something removed earlier", async () => {
    answers["GET /v1/library/removed"] = [
      { id: item(4).id, kind: "upload", title: "Lecture 4", deleted_at: "2026-12-02T09:00:00Z" },
    ];
    answers[`POST /v1/library/items/${item(4).id}/restore`] = item(4);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Recently removed" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Recently removed from your Library",
    });
    answers["GET /v1/library/removed"] = [];
    // Read again once the row was there.
    await within(dialog)
      .findByRole("button", { name: /^Bring back.*Lecture 4/ })
      .then((button) => userEvent.click(button));
    expect(await within(dialog).findByText("You haven’t removed anything.")).toBeVisible();
    expect(did("POST", `/v1/library/items/${item(4).id}/restore`)).toHaveLength(1);
  });
});
