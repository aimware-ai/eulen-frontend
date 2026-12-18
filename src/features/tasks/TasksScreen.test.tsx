import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { CAPABILITIES_KEY } from "../capabilities";
import { capabilitiesSchema } from "../capabilities/api";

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

const { TasksScreen } = await import("./TasksScreen");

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

/** A plan with no tasks at all: Plus is held and in force, and its matrix has none. */
const WITHOUT_TASKS = capabilitiesSchema.parse({
  tier: "plus",
  held_tier: "plus",
  status: "active",
  dormant: false,
  capabilities: { ...matrix, agent_tasks: false },
  reasoning: { levels: ["low"], default: "low" },
  tiers: { plus: { ...matrix, agent_tasks: false } },
  plans: [],
  default_interval: "year",
});

/** The plan paused: Max is held, Idle is in force, so nothing new can start and what is held waits. */
const DORMANT = capabilitiesSchema.parse({
  tier: "idle",
  held_tier: "max",
  status: "paused",
  dormant: true,
  capabilities: { ...matrix, agent_tasks: false },
  reasoning: { levels: ["low"], default: "low" },
  tiers: { idle: { ...matrix, agent_tasks: false }, max: matrix },
  plans: [],
  default_interval: "year",
});

const WATCH = "8d3c2b1a-0f9e-4d8c-9b7a-6f5e4d3c2b1a";
const PREP = "8d3c2b1a-0f9e-4d8c-9b7a-6f5e4d3c2b1b";
const DONE = "8d3c2b1a-0f9e-4d8c-9b7a-6f5e4d3c2b1c";
const THREAD = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

function task(overrides: Record<string, unknown> = {}) {
  return {
    id: WATCH,
    kind: "recurring_monitoring",
    instruction: "Tell me when week 5 is posted",
    status: "active",
    schedule_kind: "recurring",
    timezone: "Asia/Amman",
    rrule: "FREQ=WEEKLY;BYDAY=MO;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
    next_run_at: "2026-12-14T06:00:00Z",
    deadline_at: null,
    prepare_before_minutes: 1440,
    skills: [],
    consecutive_failures: 0,
    check_credits: "0.5",
    thread_id: THREAD,
    monitoring_target_url: "https://course.example.edu/bio101",
    created_at: "2026-12-09T10:00:00Z",
    last_run_at: null,
    ...overrides,
  };
}

/** The tasks as the backend holds them: an action changes one, and the lists are read from here. */
let tasks: ReturnType<typeof task>[] = [];
/** How the backend answers an action: the changed task, unless a test refuses it. */
let acted: (id: string, action: string) => Response;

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

function actions() {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === "PATCH")
    .map(([input]) => {
      const url = new URL(urlOf(input));
      return `${url.pathname}?action=${url.searchParams.get("action") ?? ""}`;
    });
}

const STATUS_AFTER: Record<string, string> = {
  pause: "paused",
  resume: "active",
  cancel: "cancelled",
};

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
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
  vi.stubGlobal("ResizeObserver", StillObserver);
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  tasks = [
    task(),
    task({ id: PREP, instruction: "Prepare me for the midterm", status: "paused" }),
    task({ id: DONE, instruction: "Compare the two papers", status: "completed" }),
  ];
  acted = (id, action) => {
    tasks = tasks.map((each) =>
      each.id === id ? { ...each, status: STATUS_AFTER[action] ?? each.status } : each,
    );
    return json(tasks.find((each) => each.id === id));
  };
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input));
    if (url.pathname === "/v1/capabilities/tasks") {
      return Promise.resolve(
        json({ max_standing: 50, standing: 2, monitoring_check_credits: "0.5" }),
      );
    }
    if ((init?.method ?? "GET") === "GET" && url.pathname === "/v1/tasks") {
      const statuses = url.searchParams.getAll("status");
      return Promise.resolve(json(tasks.filter((each) => statuses.includes(each.status))));
    }
    if (init?.method === "PATCH" && url.pathname.startsWith("/v1/tasks/")) {
      return Promise.resolve(
        acted(url.pathname.slice("/v1/tasks/".length), url.searchParams.get("action") ?? ""),
      );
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

function setup(locale: "en" | "ar" = "en", capabilities = CAPABILITIES) {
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
  queryClient.setQueryData(CAPABILITIES_KEY, capabilities);
  const router = createRouter({
    routeTree: createRootRoute({ component: TasksScreen }),
    history: createMemoryHistory({ initialEntries: ["/tasks"] }),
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

const menuOf = (instruction: string) => `More for ⁨${instruction}⁩`;

async function standing() {
  return screen.findByRole("list", { name: "Your standing tasks" });
}

describe("the tasks list's row menu", () => {
  it("gives each task its menu beside its link, with what its state allows", async () => {
    const user = userEvent.setup();
    setup();
    const list = await standing();
    const [active, paused] = within(list).getAllByRole("listitem");
    const menu = within(active!).getByRole("button", {
      name: menuOf("Tell me when week 5 is posted"),
    });
    expect(within(active!).getByRole("link")).not.toContainElement(menu);

    await user.click(menu);
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Pause",
      "Change",
      "Open conversation",
      "End task",
    ]);
    await user.keyboard("{Escape}");

    await user.click(
      within(paused!).getByRole("button", { name: menuOf("Prepare me for the midterm") }),
    );
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Resume",
      "Change",
      "Open conversation",
      "End task",
    ]);
    await user.keyboard("{Escape}");

    // A task that is over keeps only the way to its conversation.
    const finished = screen.getByRole("list", { name: "Your finished tasks" });
    await user.click(
      within(finished).getByRole("button", { name: menuOf("Compare the two papers") }),
    );
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Open conversation",
    ]);
  });

  it("offers no menu for a finished task with no conversation", async () => {
    tasks = [task({ id: DONE, status: "completed", thread_id: null })];
    setup();
    const finished = await screen.findByRole("list", { name: "Your finished tasks" });
    expect(within(finished).getByRole("link")).toBeInTheDocument();
    expect(within(finished).queryByRole("button")).toBeNull();
  });

  it("pauses and resumes from the row, and the list says so", async () => {
    const user = userEvent.setup();
    setup();
    const list = await standing();
    const row = () => within(list).getAllByRole("listitem")[0]!;
    await user.click(
      within(row()).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Pause" }));
    await waitFor(() => expect(actions()).toEqual([`/v1/tasks/${WATCH}?action=pause`]));
    await waitFor(() => expect(within(row()).getByText("Paused")).toBeInTheDocument());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Task paused" }));

    await user.click(
      within(row()).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Resume" }));
    await waitFor(() => expect(actions()).toContain(`/v1/tasks/${WATCH}?action=resume`));
    await waitFor(() => expect(within(row()).getByText("Active")).toBeInTheDocument());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Task resumed" }));
  });

  it("opens the task's form and its conversation from the row", async () => {
    const user = userEvent.setup();
    const { router } = setup();
    const list = await standing();
    await user.click(
      within(list).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Change" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/tasks/${WATCH}/edit`));

    await user.click(
      within(list).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Open conversation" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/chat/${THREAD}`));
  });

  it("ends a task only once confirmed, then takes it off the list and moves focus to the next", async () => {
    const user = userEvent.setup();
    setup();
    const list = await standing();
    await user.click(
      within(list).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "End task" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("End this task?");
    expect(actions()).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "End task" }));

    await waitFor(() => expect(actions()).toEqual([`/v1/tasks/${WATCH}?action=cancel`]));
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(1));
    // Not moved to another part of the list: gone.
    expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Task ended" }));
    await waitFor(() =>
      expect(within(list).getByRole("link", { name: /Prepare me for the midterm/u })).toHaveFocus(),
    );
  });

  it("keeps the confirmation open and says so when ending is refused", async () => {
    const user = userEvent.setup();
    acted = () => json({ error: { code: "internal", message: null } }, 500);
    setup();
    const list = await standing();
    await user.click(
      within(list).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "End task" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "End task" }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "That didn’t work" })),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("names the menu and its actions in Arabic", async () => {
    const user = userEvent.setup();
    setup("ar");
    const list = await screen.findByRole("list", { name: "مهامك القائمة" });
    await user.click(
      within(list).getByRole("button", {
        name: "المزيد لـ ⁨Tell me when week 5 is posted⁩",
      }),
    );
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "إيقاف مؤقت",
      "تغيير",
      "فتح المحادثة",
      "إنهاء المهمة",
    ]);
  });
});

/** The statuses each read of the list asked for, one entry per request. */
function listedStatuses(): string[] {
  return fetchMock.mock.calls
    .filter(([input, init]) => {
      const url = new URL(urlOf(input));
      return (init?.method ?? "GET") === "GET" && url.pathname === "/v1/tasks";
    })
    .map(([input]) => new URL(urlOf(input)).searchParams.getAll("status").join(","));
}

async function endFromRow(instruction: string) {
  const user = userEvent.setup();
  const list = await standing();
  await user.click(within(list).getByRole("button", { name: menuOf(instruction) }));
  await user.click(await screen.findByRole("menuitem", { name: "End task" }));
  const dialog = await screen.findByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: "End task" }));
}

describe("an ended task", () => {
  it("leaves the list for good: never listed as ended, and nothing left saying Cancelled", async () => {
    setup();
    await endFromRow("Tell me when week 5 is posted");
    await waitFor(() => expect(actions()).toEqual([`/v1/tasks/${WATCH}?action=cancel`]));
    await waitFor(() => expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull());
    expect(screen.queryByText("Cancelled")).toBeNull();
    expect(screen.queryByText(/cancelled/iu)).toBeNull();
    // The finished ones are asked for as finished alone, so an ended task is never read back.
    expect(new Set(listedStatuses())).toEqual(new Set(["active,paused", "completed"]));
    expect(screen.getByRole("list", { name: "Your finished tasks" })).toBeInTheDocument();
  });

  it("is not shown when the backend still holds it, on a fresh load", async () => {
    tasks = [
      task({ id: WATCH, status: "cancelled" }),
      task({ id: DONE, instruction: "Compare the two papers", status: "completed" }),
    ];
    setup();
    const finished = await screen.findByRole("list", { name: "Your finished tasks" });
    expect(within(finished).getAllByRole("listitem")).toHaveLength(1);
    expect(within(finished).getByText("Compare the two papers")).toBeInTheDocument();
    expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull();
    expect(screen.queryByText("Cancelled")).toBeNull();
  });

  it("leaves Eulen's empty state when it was the last task, and keeps it after a reload", async () => {
    tasks = [task()];
    setup();
    await endFromRow("Tell me when week 5 is posted");
    const heading = await screen.findByRole("heading", { name: "Hand off work that keeps going" });
    expect(heading).toBeVisible();
    // Eulen above it, large and ready, drawn for the eye alone.
    const character = document.querySelector(".eulen-character");
    expect(character).toHaveAttribute("data-state", "idle");
    expect(character).toHaveAttribute("data-size", "large");
    expect(character).toHaveAttribute("aria-hidden", "true");
    expect(screen.getAllByRole("link", { name: /^Set up: / })).toHaveLength(3);
    expect(screen.queryByText("Cancelled")).toBeNull();
    // Focus lands on the way to a new one, as no task is left to take it.
    await waitFor(() => expect(screen.getByRole("link", { name: "New task" })).toHaveFocus());

    // A reload reads the lists again from the backend, which still holds the task as cancelled.
    cleanup();
    setup();
    expect(
      await screen.findByRole("heading", { name: "Hand off work that keeps going" }),
    ).toBeVisible();
    expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull();
  });

  it("is taken off the list, and said so, when the backend answers another action with it ended", async () => {
    const user = userEvent.setup();
    setup();
    const list = await standing();
    // Ended in another tab before this one acted: pausing it answers with the ended task.
    tasks = tasks.map((each) => (each.id === WATCH ? { ...each, status: "cancelled" } : each));
    acted = (id) => json(tasks.find((each) => each.id === id));
    await user.click(
      within(list).getByRole("button", { name: menuOf("Tell me when week 5 is posted") }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Pause" }));
    await waitFor(() => expect(actions()).toEqual([`/v1/tasks/${WATCH}?action=pause`]));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Task ended" }));
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: "Task paused" }));
    await waitFor(() => expect(screen.queryByText("Tell me when week 5 is posted")).toBeNull());
    expect(screen.queryByText("Cancelled")).toBeNull();
  });

  it("is the same empty state in Arabic, with the words of the finished ones", async () => {
    tasks = [task({ status: "cancelled" })];
    setup("ar");
    expect(
      await screen.findByRole("heading", { name: "سلّم عملًا يستمر من تلقاء نفسه" }),
    ).toBeVisible();
    expect(document.querySelector(".eulen-character")).toHaveAttribute("data-size", "large");
    expect(screen.queryByText("مُنهاة")).toBeNull();
  });
});

/**
 * The finished tasks are answered by `finished` (a refusal by default, which is not a failure that is read
 * again by itself), and everything else as the backend holds it.
 */
function answerFinished(
  finished: () => Response | Promise<Response> = () =>
    json({ error: { code: "forbidden", message: null } }, 403),
) {
  const read = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input));
    const asksFinished =
      (init?.method ?? "GET") === "GET" &&
      url.pathname === "/v1/tasks" &&
      url.searchParams.getAll("status").includes("completed");
    if (asksFinished) return Promise.resolve(finished());
    return read?.(input, init) ?? Promise.reject(new Error("no answer"));
  });
}

describe("a Finished part that could not be read", () => {
  it("is read again in place: the standing tasks stay, and only the part holds its own place", async () => {
    const user = userEvent.setup();
    tasks = [task()];
    let answer: () => Response | Promise<Response> = () =>
      json({ error: { code: "forbidden", message: null } }, 403);
    answerFinished(() => answer());
    setup();
    const part = await screen.findByRole("region", { name: "Finished" });
    const later = Promise.withResolvers<Response>();
    answer = () => later.promise;
    await user.click(within(part).getByRole("button", { name: "Try again" }));
    // Nothing the page had drawn goes: not the standing tasks, and not the part itself.
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Finished" }).querySelector(".eulen-placeholder"),
      ).not.toBeNull(),
    );
    expect(screen.getByRole("list", { name: "Your standing tasks" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    later.resolve(
      json([task({ id: DONE, instruction: "Compare the two papers", status: "completed" })]),
    );
    expect(await screen.findByRole("list", { name: "Your finished tasks" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Your standing tasks" })).toBeInTheDocument();
  });

  it("is not hidden behind Tasks aren't in your plan, which is said only when it could be read", async () => {
    tasks = [];
    setup("en", WITHOUT_TASKS);
    expect(await screen.findByRole("heading", { name: "Tasks aren’t in your plan" })).toBeVisible();

    cleanup();
    answerFinished();
    setup("en", WITHOUT_TASKS);
    // It could be holding tasks the plan no longer includes: the failure is said in place instead.
    expect(await screen.findByRole("region", { name: "Finished" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Tasks aren’t in your plan" })).toBeNull();
  });
});

describe("the page's own empty view", () => {
  it("is drawn for a paused plan too, asleep, with nothing to set up that the plan cannot start", async () => {
    // Every task ended (or none ever made) while the plan is paused: the page must not be a bare banner.
    tasks = [task({ status: "cancelled" })];
    setup("en", DORMANT);
    expect(
      await screen.findByRole("heading", { name: "Hand off work that keeps going" }),
    ).toBeVisible();
    expect(screen.getByText(/Your plan doesn’t include tasks right now/u)).toBeVisible();
    const character = document.querySelector(".eulen-character");
    expect(character).toHaveAttribute("data-state", "sleeping");
    expect(character).toHaveAttribute("data-size", "large");
    expect(character).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("link", { name: /^Set up: / })).toBeNull();
    expect(screen.queryByRole("link", { name: "New task" })).toBeNull();
  });

  it("is not drawn beside a Finished part that could not be read: nothing is known to be missing", async () => {
    tasks = [];
    answerFinished();
    setup();
    const part = await screen.findByRole("region", { name: "Finished" });
    expect(within(part).getByRole("button", { name: "Try again" })).toBeInTheDocument();
    // It could be hiding finished tasks, so the page does not say there are none.
    expect(screen.queryByRole("heading", { name: "Hand off work that keeps going" })).toBeNull();
    expect(document.querySelector(".eulen-character")).toBeNull();
  });
});
