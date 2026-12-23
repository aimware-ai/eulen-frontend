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
import { CAPABILITIES_KEY } from "../capabilities";
import { capabilitiesSchema } from "../capabilities/api";
import { ME_KEY, type Me } from "../preferences";
import type { NewTaskSearch } from "./TaskFormScreen";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { NewTaskScreen } = await import("./TaskFormScreen");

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

const TASK = {
  id: "8d3c2b1a-0f9e-4d8c-9b7a-6f5e4d3c2b1a",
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
  thread_id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  monitoring_target_url: "https://course.example.edu/bio101",
  created_at: "2026-12-09T10:00:00Z",
  last_run_at: null,
};

const fetchMock = vi.fn<typeof fetch>();
let created: (init: RequestInit | undefined) => Response;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

/** A request's JSON body, as the client sent it. */
function bodyOf(init: RequestInit | undefined): unknown {
  return typeof init?.body === "string" ? JSON.parse(init.body) : null;
}

function posts() {
  return fetchMock.mock.calls.filter(
    ([input, init]) => init?.method === "POST" && urlOf(input).endsWith("/v1/tasks"),
  );
}

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  created = () => json(TASK);
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    if (url.endsWith("/v1/capabilities/tasks")) {
      return Promise.resolve(
        json({ max_standing: 50, standing: 3, monitoring_check_credits: "0.5" }),
      );
    }
    if (url.includes("/v1/skills")) return Promise.resolve(json({ categories: [] }));
    if (init?.method === "POST" && url.endsWith("/v1/tasks")) {
      try {
        return Promise.resolve(created(init));
      } catch (error) {
        return Promise.reject(error);
      }
    }
    return Promise.resolve(json({ error: { code: "not_found", message: null } }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function setup(search: NewTaskSearch = {}, { planKnown = true }: { planKnown?: boolean } = {}) {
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
  if (planKnown) queryClient.setQueryData(CAPABILITIES_KEY, CAPABILITIES);
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <NewTaskScreen search={search} /> }),
    history: createMemoryHistory({ initialEntries: ["/tasks/new"] }),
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

describe("setting up a task", () => {
  it("says what is missing at its field, focuses it, and sends nothing", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: "Set up task" }));
    const instruction = screen.getByRole("textbox", {
      name: "What should I look for on this page?",
    });
    await waitFor(() => expect(instruction).toHaveFocus());
    expect(instruction).toHaveAccessibleDescription(/Write what the task should do\./u);
    expect(screen.getByText("Add the page’s address.")).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it("sends a page to watch on chosen days, in the account's time zone, with one key", async () => {
    const user = userEvent.setup();
    const { router } = setup({ type: "recurring_monitoring" });
    await user.type(
      await screen.findByRole("textbox", { name: "What should I look for on this page?" }),
      "Tell me when week 5 is posted",
    );
    const url = screen.getByRole("textbox", { name: "The page to watch" });
    await user.type(url, "https://course.example.edu/bio101");
    expect(url).toHaveAccessibleDescription(
      /Each check of a page costs at most 0\.5 credits, and a PDF that much for each of its pages read\./u,
    );
    expect(screen.getByText("Times are in ⁨Asia/Amman⁩.")).toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: "How often" }));
    await user.click(await screen.findByRole("option", { name: "On these days" }));
    const days = screen.getByRole("group", { name: "Days" });
    await user.click(within(days).getByRole("checkbox", { name: "Mon" }));
    await user.click(within(days).getByRole("checkbox", { name: "Thu" }));
    await user.click(screen.getByRole("button", { name: "Set up task" }));

    await waitFor(() => expect(posts()).toHaveLength(1));
    const [, init] = posts()[0]!;
    expect(bodyOf(init)).toEqual({
      instruction: "Tell me when week 5 is posted",
      timezone: "Asia/Amman",
      monitoring_target_url: "https://course.example.edu/bio101",
      skills: [],
      schedule_kind: "recurring",
      rrule: "FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
      deadline_at: null,
      prepare_before: "one_day",
      kind: "recurring_monitoring",
      run_now: false,
    });
    expect(new Headers(init?.headers).get("Idempotency-Key")).toMatch(/^[0-9a-f-]{36}$/u);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/tasks/${TASK.id}`));
  });

  it("says a refusal at the field it concerns, keeping everything typed", async () => {
    const user = userEvent.setup();
    created = () =>
      json(
        {
          error: {
            code: "invalid_scope",
            message: null,
            details: { code: "monitoring_url_not_public", reason: "private address" },
          },
        },
        422,
      );
    setup({ type: "recurring_monitoring" });
    await user.type(
      await screen.findByRole("textbox", { name: "What should I look for on this page?" }),
      "Watch it",
    );
    const url = screen.getByRole("textbox", { name: "The page to watch" });
    await user.type(url, "http://10.0.0.1/admin");
    await user.click(screen.getByRole("button", { name: "Set up task" }));
    await waitFor(() => expect(url).toHaveFocus());
    expect(url).toHaveAccessibleDescription(
      /That address isn’t a public web page I can watch\. Check it, or choose another page\./u,
    );
    expect(url).toHaveValue("http://10.0.0.1/admin");
  });

  it("hands research off now, as a one-time task with no deadline", async () => {
    const user = userEvent.setup();
    created = () => json({ ...TASK, kind: "parallel_research", rrule: null });
    setup({ type: "parallel_research" });
    expect(await screen.findByRole("radio", { name: "Now" })).toBeChecked();
    await user.type(
      screen.getByRole("textbox", { name: "What should I research?" }),
      "Compare three models of membrane transport",
    );
    await user.click(screen.getByRole("button", { name: "Set up task" }));
    await waitFor(() => expect(posts()).toHaveLength(1));
    const body = bodyOf(posts()[0]![1]);
    expect(body).toMatchObject({
      kind: "parallel_research",
      schedule_kind: "deadline",
      rrule: null,
      deadline_at: null,
      run_now: true,
      monitoring_target_url: null,
    });
    expect(body).not.toHaveProperty("thread_id");
  });

  it("starts an exam's preparation a week ahead, saying each run and its cost before it is saved", async () => {
    const user = userEvent.setup();
    const course = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e70";
    created = () => json({ ...TASK, kind: "deadline_prep", rrule: null });
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-04T09:00:00Z") });
    setup({ type: "deadline_prep", course });
    await user.click(await screen.findByRole("button", { name: /^Deadline(?! time)/u }));
    await user.click(await screen.findByRole("button", { name: /January 20/u }));
    const lead = await screen.findByRole("combobox", { name: "Start preparing" });
    expect(lead).toHaveTextContent("1 week before");
    expect(
      screen.getByText(
        "Runs 3 times: Jan 13, 2027, Jan 17, 2027, and Jan 19, 2027. Each run uses your allowance.",
      ),
    ).toBeVisible();
    await user.click(lead);
    await user.click(await screen.findByRole("option", { name: "1 day before" }));
    expect(
      screen.getByText("Runs once: Jan 19, 2027. Each run uses your allowance."),
    ).toBeVisible();
    await user.type(
      screen.getByRole("textbox", { name: "What are you preparing for?" }),
      "Focus on membranes",
    );
    await user.click(screen.getByRole("button", { name: "Set up task" }));
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(bodyOf(posts()[0]![1])).toMatchObject({
      kind: "deadline_prep",
      course_id: course,
      deadline_at: "2027-01-20T09:00:00",
      prepare_before: "one_day",
    });
  });

  it("says the page could not open when the plan cannot be read, never that tasks are not in it", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(json({ error: { code: "not_found", message: null } }, 404)),
    );
    setup({}, { planKnown: false });
    expect(await screen.findByText("Tasks couldn’t be opened just now.")).toBeInTheDocument();
    expect(screen.queryByText("Tasks aren’t in your plan")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("keeps one key for the same task tried again, and a new one once the task is changed", async () => {
    const user = userEvent.setup();
    // No answer ever reaches the first wording (a connection lost each time); the changed one is set up.
    created = (init) => {
      const body = bodyOf(init);
      const wording =
        typeof body === "object" && body !== null && "instruction" in body
          ? body.instruction
          : null;
      if (typeof wording !== "string" || !wording.includes("reworded")) {
        throw new TypeError("Failed to fetch");
      }
      return json(TASK);
    };
    setup({ type: "parallel_research" });
    const instruction = await screen.findByRole("textbox", { name: "What should I research?" });
    await user.type(instruction, "First question");
    await user.click(screen.getByRole("button", { name: "Set up task" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Set up task" })).toBeEnabled(), {
      timeout: 30_000,
    });
    const first = posts().map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"));
    expect(new Set(first).size).toBe(1);
    await user.type(instruction, ", reworded");
    await user.click(screen.getByRole("button", { name: "Set up task" }));
    await waitFor(() => expect(posts().length).toBeGreaterThan(first.length));
    const last = new Headers(posts().at(-1)?.[1]?.headers).get("Idempotency-Key");
    expect(last).not.toBe(first[0]);
  }, 40_000);
});
