import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { CAPABILITIES_KEY } from "../capabilities";
import { capabilitiesSchema } from "../capabilities/api";
import { ME_KEY, type Me } from "../preferences";
import { flattenPages, type TaskPages } from "./queries";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
// Hoisted with the mock: the app's own imports below reach the toast module before this file's body runs.
const toast = vi.hoisted(() =>
  Object.assign(vi.fn<(input: Record<string, unknown>) => void>(), {
    update: vi.fn<() => void>(),
    dismiss: vi.fn<() => void>(),
  }),
);
vi.mock("../../components/toast/toast", () => ({ toast }));

const { TaskScreen } = await import("./TaskScreen");
const { EditTaskScreen } = await import("./TaskFormScreen");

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

const matrix = {
  reasoning_levels: ["low"],
  deep_research: "full",
  council: true,
  agent_tasks: true,
  study_groups: true,
  study_group_membership: true,
  dashboard: "full",
  writer: "high_throughput",
};

const CAPABILITIES = capabilitiesSchema.parse({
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

const TASK_ID = "8d3c2b1a-0f9e-4d8c-9b7a-6f5e4d3c2b1a";

function task(status: string) {
  return {
    id: TASK_ID,
    kind: "recurring_monitoring",
    instruction: "Tell me when week 5 is posted",
    status,
    schedule_kind: "recurring",
    timezone: "Asia/Amman",
    rrule: "FREQ=WEEKLY;BYDAY=MO;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
    next_run_at: "2026-12-14T06:00:00Z",
    deadline_at: null,
    prepare_before_minutes: 1440,
    skills: [],
    consecutive_failures: 0,
    check_credits: "0.5",
    thread_id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    monitoring_target_url: "https://course.example.edu/bio101",
    created_at: "2026-12-09T10:00:00Z",
    last_run_at: null,
  };
}

/** The task as the backend holds it now: an action changes it, and every read comes from here. */
let held: ReturnType<typeof task>;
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
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
  vi.stubGlobal("ResizeObserver", StillObserver);
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  held = task("active");
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input));
    const method = init?.method ?? "GET";
    if (url.pathname === `/v1/tasks/${TASK_ID}` && method === "GET") {
      return Promise.resolve(json(held));
    }
    if (url.pathname === `/v1/tasks/${TASK_ID}/runs`) return Promise.resolve(json([]));
    if (url.pathname === `/v1/tasks/${TASK_ID}` && method === "PATCH") {
      held = {
        ...held,
        status: url.searchParams.get("action") === "cancel" ? "cancelled" : held.status,
      };
      return Promise.resolve(json(held));
    }
    if (url.pathname === "/v1/capabilities/tasks") {
      return Promise.resolve(
        json({ max_standing: 50, standing: 1, monitoring_check_credits: "0.5" }),
      );
    }
    if (url.pathname === "/v1/skills") return Promise.resolve(json({ categories: [] }));
    if (url.pathname === "/v1/tasks") return Promise.resolve(json([]));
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

/** The standing list's place in the cache, and the count beside it: what the page is drawn from before it is read again. */
const STANDING_LIST = ["tasks", "list", "active", "paused"] as const;
const COUNT = ["tasks", "capabilities"] as const;

/**
 * The page a student comes back to, drawn from what the cache holds when it first appears (read once, as
 * its first paint is), without reading the backend: whatever it holds then is what they would see first.
 */
function CachedList() {
  const queryClient = useQueryClient();
  const [drawn] = useState(() => ({
    rows: flattenPages(queryClient.getQueryData<TaskPages>(STANDING_LIST)).map(
      (each) => each.instruction,
    ),
    count: queryClient.getQueryData<{ standing: number; max_standing: number }>(COUNT),
  }));
  return (
    <>
      <p>The list of tasks</p>
      {drawn.count === undefined ? null : (
        <p>
          {drawn.count.standing} of {drawn.count.max_standing} standing tasks
        </p>
      )}
      <ul>
        {drawn.rows.map((instruction) => (
          <li key={instruction}>{instruction}</li>
        ))}
      </ul>
    </>
  );
}

function setup(path: "page" | "edit" = "page") {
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
  queryClient.setQueryData(CAPABILITIES_KEY, CAPABILITIES);
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: `/tasks/${TASK_ID}`,
    component: () => <TaskScreen taskId={TASK_ID} />,
  });
  const edit = createRoute({
    getParentRoute: () => root,
    path: `/tasks/${TASK_ID}/edit`,
    component: () => <EditTaskScreen taskId={TASK_ID} />,
  });
  const list = createRoute({
    getParentRoute: () => root,
    path: "/tasks",
    component: CachedList,
  });
  const router = createRouter({
    routeTree: root.addChildren([page, edit, list]),
    history: createMemoryHistory({
      initialEntries: [path === "edit" ? `/tasks/${TASK_ID}/edit` : `/tasks/${TASK_ID}`],
    }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return { router, queryClient };
}

/** The next reads of the task fail; what is on screen came from an earlier one. */
function failReads() {
  const answer = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) =>
    new URL(urlOf(input)).pathname === `/v1/tasks/${TASK_ID}`
      ? Promise.resolve(json({ error: { code: "not_available", message: null } }, 400))
      : (answer?.(input, init) ?? Promise.reject(new Error("unanswered"))),
  );
}

/** Reads the task again, and lets the page draw the outcome (the cache tells it a tick later). */
function readAgain(queryClient: QueryClient) {
  return act(async () => {
    await queryClient.refetchQueries({ queryKey: ["tasks", "task", TASK_ID] });
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

describe("a task read again without success", () => {
  it("keeps the task on its page", async () => {
    const { queryClient } = setup();
    expect(await screen.findByRole("heading", { name: held.instruction })).toBeVisible();
    failReads();
    await readAgain(queryClient);
    expect(queryClient.getQueryState(["tasks", "task", TASK_ID])?.status).toBe("error");
    expect(screen.getByRole("heading", { name: held.instruction })).toBeVisible();
  });

  it("keeps what the student has changed in its form", async () => {
    const { queryClient } = setup("edit");
    const user = userEvent.setup();
    const field = await screen.findByRole("textbox", { name: /What should I look for/ });
    await user.type(field, " and week 6");
    failReads();
    await readAgain(queryClient);
    expect(screen.getByRole("textbox", { name: /What should I look for/ })).toHaveValue(
      `${held.instruction} and week 6`,
    );
  });
});

async function endFromPage() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "End task" }));
  const dialog = await screen.findByRole("alertdialog", { name: "End this task?" });
  await user.click(within(dialog).getByRole("button", { name: "End task" }));
}

describe("a task that was ended", () => {
  it("shows every run a preparation has ahead, not only the next", async () => {
    held = Object.assign(task("active"), {
      kind: "deadline_prep",
      schedule_kind: "deadline",
      rrule: null,
      deadline_at: "2026-12-21T06:00:00Z",
      prepare_before_minutes: 10080,
      upcoming_runs: ["2026-12-14T06:00:00Z", "2026-12-18T06:00:00Z", "2026-12-20T06:00:00Z"],
    });
    setup();
    const runs = (await screen.findByText("Upcoming runs")).closest("dl");
    expect(runs).toHaveTextContent(/Dec 14, 2026.*Dec 18, 2026.*Dec 20, 2026/u);
    expect(screen.queryByText("Next run")).toBeNull();
  });

  it("is not there to open: its address says so, with the way back, and no Cancelled", async () => {
    held = task("cancelled");
    setup();
    expect(await screen.findByRole("heading", { name: "This task isn’t here" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to Tasks" })).toHaveAttribute("href", "/tasks");
    expect(screen.queryByText("Cancelled")).toBeNull();
    expect(screen.queryByRole("button", { name: "End task" })).toBeNull();
    expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull();
    // Drawn as a page that could not be shown: Eulen, looking away, and not an alert.
    expect(document.querySelector(".eulen-character")).toHaveAttribute("data-state", "failed");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is not there to change either", async () => {
    held = task("cancelled");
    setup("edit");
    expect(await screen.findByRole("heading", { name: "This task isn’t here" })).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("This task has ended, so it can’t be changed.")).toBeNull();
  });

  it("takes the student back to the list when they end it from its page, and keeps nothing of it", async () => {
    const { router, queryClient } = setup();
    await endFromPage();

    await waitFor(() => expect(router.state.location.pathname).toBe("/tasks"));
    expect(await screen.findByText("The list of tasks")).toBeVisible();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Task ended" }));
    expect(screen.queryByText("Cancelled")).toBeNull();
    // Nothing of it is kept: a way back to its address reads it afresh and finds it gone.
    await waitFor(() =>
      expect(queryClient.getQueryData(["tasks", "task", TASK_ID])).toBeUndefined(),
    );
  });

  it("is not on the list they come back to, nor in the count beside it, even before they are read again", async () => {
    const { router, queryClient } = setup();
    // The student came from the list a moment ago, so the cache still holds it, with the task in it and
    // in the count of what stands.
    queryClient.setQueryData(STANDING_LIST, {
      pageParams: [null],
      pages: [{ body: [task("active")], nextCursor: null }],
    });
    queryClient.setQueryData(COUNT, {
      max_standing: 50,
      standing: 1,
      monitoring_check_credits: "0.5",
    });
    await endFromPage();

    await waitFor(() => expect(router.state.location.pathname).toBe("/tasks"));
    expect(await screen.findByText("The list of tasks")).toBeVisible();
    // First drawn from the cache: the task they ended is not there for a moment and then gone, and no
    // figure still counts it (the backend gives the new one).
    expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull();
    expect(screen.queryByText(/standing tasks/u)).toBeNull();
  });
});
