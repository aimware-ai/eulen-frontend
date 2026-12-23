import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import type { Me } from "../preferences/api";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { DashboardScreen, findingHref, isNew } = await import("./DashboardScreen");
const { dashboardSchema } = await import("./api");

const THREAD = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";
const OLDER = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1f";
const TASK = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const WATCH = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02";
const MESSAGE = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a03";
const RECAP = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a04";
const DATA = "2c4e6a8b-1d3f-4a5b-8c7d-9e0f1a2b3c4d";
const WAVES = "2c4e6a8b-1d3f-4a5b-8c7d-9e0f1a2b3c4e";

/** Catalogue courses as the backend names them on a Dashboard row (`CourseRefResponse`). */
const DATA_STRUCTURES = {
  id: DATA,
  code: "CS 211",
  name_en: "Data Structures",
  name_ar: "هياكل البيانات",
};
const WAVE_MECHANICS = {
  id: WAVES,
  code: "WAV 210",
  name_en: "Wave Mechanics",
  name_ar: "ميكانيكا الموجات",
};

/** A Plus student's dashboard, in the backend's shape, with a week of study behind it. */
function basic(overrides: Record<string, unknown> = {}) {
  return {
    access: "basic",
    generated_at: "2026-12-10T09:00:00Z",
    staleness_bound_seconds: 300,
    streak: { days: 4, last_active_day: "2026-12-10", active_today: true },
    usage: { general: {}, web_search: {}, overage_credits: "0", live: true },
    recent_threads: [
      {
        id: THREAD,
        title: "Thermodynamics, problem set 3",
        created_at: "2026-11-01T08:00:00Z",
        last_activity_at: "2026-12-10T08:30:00Z",
      },
      {
        id: OLDER,
        title: null,
        created_at: "2026-12-01T08:00:00Z",
        last_activity_at: "2026-12-02T08:00:00Z",
      },
    ],
    activity: {
      today: "2026-12-10",
      since: "2026-10-09",
      days: ["2026-12-01", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"],
    },
    cards_due: 0,
    latest_recap: {
      id: RECAP,
      week_start: "2026-11-30",
      summary: "You studied on four days, mostly thermodynamics.",
      facts: {
        week_start: "2026-11-30",
        week_end: "2026-12-06",
        days_studied: 4,
        turns: 23,
        streak_days: 0,
        topics: ["Thermodynamics, problem set 3", "Essay outline"],
        task_results: [],
        milestones: [3],
      },
      language: "en",
    },
    upcoming_deadlines: [],
    monitoring_results: [],
    ...overrides,
  };
}

const USAGE = {
  general: {
    pool: "general",
    remaining_5h: "40",
    remaining_5d: "300",
    capacity_5h: "50",
    capacity_5d: "400",
    fraction_remaining: "0.75",
    near: false,
  },
  web_search: {
    pool: "web_search",
    remaining_5h: "10",
    remaining_5d: "50",
    capacity_5h: "10",
    capacity_5d: "50",
    fraction_remaining: "1",
    near: false,
  },
  overage_credits: "0",
  free_allowance: null,
};

/** `GET /v1/capabilities` for an Idle account, in the backend's shape, with `overrides`. */
function planOf(overrides: Record<string, unknown>) {
  return {
    tier: "idle",
    held_tier: "idle",
    status: "active",
    dormant: false,
    capabilities: {
      reasoning_levels: ["none"],
      deep_research: "none",
      council: false,
      study_groups: false,
      study_group_membership: false,
      dashboard: "none",
      writer: "document",
    },
    reasoning: { levels: ["none"], default: "none" },
    tiers: {},
    plans: [],
    default_interval: "year",
    ...overrides,
  };
}

const fetchMock = vi.fn<typeof fetch>();
let dashboard: () => Response;
let capabilities: () => Response;
let taskCapabilities: () => Response;
let courseActivity: () => Response;
let recaps: (cursor: string | null) => Response;
let me: Me;

/** A student set up: Courses are for them, so the Dashboard asks which they are working in. */
const STUDENT: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: { id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e70", name: "Northfield University" },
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

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

beforeEach(() => {
  dashboard = () => json(200, basic());
  capabilities = () => json(200, planOf({}));
  taskCapabilities = () =>
    json(200, { max_standing: 50, standing: 0, monitoring_check_credits: "0" });
  courseActivity = () => json(200, []);
  recaps = () => json(200, [basic().latest_recap]);
  me = STUDENT;
  fetchMock.mockImplementation((input) => {
    const url = urlOf(input);
    if (url.endsWith("/v1/dashboard")) return Promise.resolve(dashboard());
    if (url.includes("/v1/recaps?")) {
      return Promise.resolve(recaps(new URL(url).searchParams.get("cursor")));
    }
    if (url.endsWith("/v1/course-activity")) return Promise.resolve(courseActivity());
    if (url.endsWith("/v1/usage")) return Promise.resolve(json(200, USAGE));
    if (url.endsWith("/v1/capabilities")) return Promise.resolve(capabilities());
    if (url.endsWith("/v1/capabilities/tasks")) return Promise.resolve(taskCapabilities());
    if (url.endsWith("/v1/me")) return Promise.resolve(json(200, me));
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.useRealTimers();
  setDeviceLocale("en");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

/** The page's date at its head: one `time`, its weekday and its date read as one. */
function dateline(): HTMLElement {
  return screen.getByText((_, element) => element?.tagName === "TIME");
}

function setup(locale: "en" | "ar" = "en") {
  // The interface's language, as the app holds it: the page's own words follow it.
  setDeviceLocale(locale);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const router = createRouter({
    routeTree: createRootRoute({ component: DashboardScreen }),
    history: createMemoryHistory({ initialEntries: ["/dashboard"] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
}

describe("DashboardScreen", () => {
  it("shows a Plus student's conversations, study days, recap and allowance, and nothing of Max's", async () => {
    setup();
    expect(
      await screen.findByRole("heading", { name: "Pick up where you left off" }),
    ).toBeVisible();
    // The page is dated by the student's own day, as the backend counts it.
    expect(dateline()).toHaveTextContent("Thursday, December 10");
    expect(dateline()).toHaveAttribute("datetime", "2026-12-10");
    const conversations = screen.getByRole("list", { name: "Your recent conversations" });
    const links = within(conversations).getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", `/chat/${THREAD}`);
    expect(links[0]).toHaveTextContent("Thermodynamics, problem set 3");
    expect(links[1]).toHaveTextContent("Untitled");

    expect(screen.getByText("4 days in a row")).toBeInTheDocument();
    expect(screen.getByText("Including today.")).toBeInTheDocument();
    expect(
      screen.getByText(
        "A day counts when you get an answer to a message, review flashcards or read three pages of your files.",
      ),
    ).toBeVisible();
    expect(screen.getByText("Days you studied, by week")).toBeInTheDocument();

    const summary = screen.getByText("You studied on four days, mostly thermodynamics.");
    expect(summary).toHaveAttribute("lang", "en");
    expect(summary).toHaveAttribute("dir", "auto");

    // Nothing is due and a Plus plan has no tasks: no "Up next" at all, rather than an empty one.
    expect(screen.queryByRole("heading", { name: "Up next" })).toBeNull();
    expect(screen.queryByText("Coming up")).toBeNull();
    // The allowance is the one Plan and usage reads.
    expect(await screen.findByText("Messages")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Plan and usage" })).toHaveAttribute("href", "/plan");
    expect(fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/usage"))).toBe(true);
    // A Plus student's dashboard never asks about tasks.
    expect(
      fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/capabilities/tasks")),
    ).toBe(false);
  });

  it("opens the recap's facts on request, said in the interface's words", async () => {
    setup();
    const trigger = await screen.findByRole("button", { name: "What this recap is drawn from" });
    expect(screen.queryByText("Days studied")).toBeNull();
    await userEvent.click(trigger);
    expect(screen.getByText("4 of 7")).toBeInTheDocument();
    expect(screen.getByText("23")).toBeInTheDocument();
    expect(screen.getByText("Essay outline")).toHaveAttribute("dir", "auto");
    expect(screen.getByText("3 days in a row")).toBeInTheDocument();
    // A recap from before courses names none, so there is no Courses row.
    expect(screen.queryByText("Courses")).toBeNull();
    // A streak that had ended by the week's close is left unsaid, not shown as zero.
    expect(screen.queryByText("In a row at the week’s end")).toBeNull();
  });

  it("says a week studied on flashcards alone as that, with no count of messages", async () => {
    const recap = basic().latest_recap;
    setup();
    dashboard = () =>
      json(
        200,
        basic({
          latest_recap: { ...recap, facts: { ...recap.facts, turns: 0, cards_reviewed: 48 } },
        }),
      );
    await userEvent.click(
      await screen.findByRole("button", { name: "What this recap is drawn from" }),
    );
    expect(screen.getByText("Flashcards reviewed")).toBeInTheDocument();
    expect(screen.getByText("48")).toBeInTheDocument();
    expect(screen.queryByText("Messages answered")).toBeNull();
  });

  it("says a week studied by reading alone as that", async () => {
    const recap = basic().latest_recap;
    dashboard = () =>
      json(
        200,
        basic({ latest_recap: { ...recap, facts: { ...recap.facts, turns: 0, pages_read: 31 } } }),
      );
    setup();
    await userEvent.click(
      await screen.findByRole("button", { name: "What this recap is drawn from" }),
    );
    expect(screen.getByText("Pages read")).toBeInTheDocument();
    expect(screen.getByText("31")).toBeInTheDocument();
  });

  it("says what the days add up to, and when each milestone was reached", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          study_record: {
            longest_streak: 9,
            study_days: 41,
            milestones: [{ days: 7, reached_on: "2026-10-04" }],
          },
        }),
      );
    setup();
    expect(await screen.findByText("Longest run")).toBeVisible();
    expect(screen.getByText("9 days in a row")).toBeVisible();
    expect(screen.getByText("41")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Milestones you’ve reached" }));
    expect(screen.getByText("7 days in a row")).toBeInTheDocument();
    expect(screen.getByText("October 4, 2026")).toBeInTheDocument();
  });

  it("opens the earlier weeks a page at a time, without the one already shown", async () => {
    const latest = basic().latest_recap;
    const week = (id: string, start: string, summary: string) => ({
      ...latest,
      id,
      week_start: start,
      summary,
      facts: null,
    });
    recaps = (cursor) =>
      cursor === null
        ? json(200, [latest, week(TASK, "2026-11-23", "Second week.")], {
            Link: '<https://api.test/v1/recaps?cursor=next>; rel="next"',
            "X-Next-Cursor": "next",
          })
        : json(200, [week(WATCH, "2026-11-16", "First week.")]);
    setup();
    const open = await screen.findByRole("button", { name: "Earlier weeks" });
    expect(fetchMock.mock.calls.some(([input]) => urlOf(input).includes("/v1/recaps"))).toBe(false);
    await userEvent.click(open);
    expect(await screen.findByText("Second week.")).toBeInTheDocument();
    expect(screen.getAllByText(latest.summary)).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByText("First week.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    expect(screen.getByRole("article", { name: "November 16" })).toBeInTheDocument();
  });

  it("says when there is no earlier week, and when they could not be read", async () => {
    recaps = () => json(400, { error: { code: "invalid_request", message: null } });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Earlier weeks" }));
    expect(await screen.findByText("Earlier weeks couldn’t load.")).toBeInTheDocument();
    recaps = () => json(200, [basic().latest_recap]);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No earlier recaps yet.")).toBeInTheDocument();
  });

  it("lists the exams the student saved on any plan here, each leading to its course", async () => {
    const exam = {
      id: TASK,
      title: "Midterm",
      course: { id: WATCH, code: null, name_en: "Optics", name_ar: "البصريات" },
      on_date: "2027-01-14",
      at_time: null,
      timezone: "Asia/Amman",
      days_left: 1,
    };
    dashboard = () =>
      json(200, basic({ upcoming_exams: [exam, { ...exam, id: RECAP, course: null }] }));
    setup();
    expect(await screen.findByRole("heading", { name: "Coming up" })).toBeVisible();
    const link = screen.getByRole("link", {
      name: new RegExp(`${isolate("Optics")}: ${isolate("Midterm")}`),
    });
    expect(link).toHaveAttribute("href", `/courses/${WATCH}`);
    expect(link).toHaveTextContent("Jan 14, 2027 · tomorrow");
    expect(screen.getByRole("link", { name: /^Midterm/ })).toHaveAttribute("href", "/courses");
  });

  it("puts what is due and what Max's tasks hold first, each leading to its place", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          access: "full",
          cards_due: 12,
          upcoming_deadlines: [
            {
              task_id: TASK,
              instruction: "Organic chemistry midterm",
              due_at: "2026-12-14T09:00:00Z",
            },
          ],
          monitoring_results: [
            {
              task_id: WATCH,
              instruction: "Course page for MATH 201",
              finished_at: "2026-12-09T07:00:00Z",
              result_ref: MESSAGE,
              thread_id: THREAD,
              message_id: MESSAGE,
            },
          ],
        }),
      );
    setup();
    expect(await screen.findByRole("heading", { name: "Up next" })).toBeVisible();
    expect(screen.getByText("12 cards are due for review")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review due cards" })).toHaveAttribute(
      "href",
      "/cards/review",
    );
    expect(screen.getByRole("link", { name: /Organic chemistry midterm/ })).toHaveAttribute(
      "href",
      `/tasks/${TASK}`,
    );
    expect(screen.getByRole("link", { name: /Course page for MATH 201/ })).toHaveAttribute(
      "href",
      `/chat/${THREAD}?at=${MESSAGE}`,
    );
    // With something coming up, a Max student is not invited to set up a task.
    expect(screen.queryByText("Hand off work that keeps going")).toBeNull();
  });

  it("names the course of each due review and a deadline's course", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          access: "full",
          cards_due: 6,
          courses_due: [
            { course: DATA_STRUCTURES, due: 3 },
            { course: WAVE_MECHANICS, due: 1 },
          ],
          upcoming_deadlines: [
            {
              task_id: TASK,
              instruction: "Prepare me for the final",
              due_at: "2026-12-14T09:00:00Z",
              course: DATA_STRUCTURES,
            },
          ],
        }),
      );
    setup();
    expect(await screen.findByText("6 cards are due for review")).toBeInTheDocument();
    // The total stays the lead; the courses say where the due cards are, each to its own review.
    const byCourse = screen.getByRole("list", { name: "Due in each course" });
    const due = within(byCourse).getAllByRole("link");
    expect(due.map((link) => link.getAttribute("href"))).toEqual([
      `/cards/review?course=${DATA}`,
      `/cards/review?course=${WAVES}`,
    ]);
    expect(due[0]).toHaveTextContent("Data Structures");
    expect(due[0]).toHaveTextContent("3 cards due");
    expect(due[1]).toHaveTextContent("1 card due");
    // A deadline names its course beside the student's own words.
    const deadline = screen.getByRole("link", { name: /Prepare me for the final/ });
    expect(deadline).toHaveTextContent(/Data Structures.*, due/);
  });

  it("names courses in Arabic, with Arabic counts and the course's Arabic name", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          cards_due: 2,
          courses_due: [{ course: DATA_STRUCTURES, due: 2 }],
        }),
      );
    setup("ar");
    const byCourse = await screen.findByRole("list", { name: "المستحق في كل مقرر" });
    expect(within(byCourse).getByRole("link")).toHaveTextContent("هياكل البيانات");
    expect(within(byCourse).getByRole("link")).toHaveTextContent("بطاقتان مستحقتان");
  });

  it("lists the courses the student is working in, latest first, each to its page", async () => {
    courseActivity = () =>
      json(200, [
        { course: DATA_STRUCTURES, last_activity_at: "2026-12-10T08:00:00Z" },
        { course: WAVE_MECHANICS, last_activity_at: "2026-12-02T08:00:00Z" },
      ]);
    setup();
    const section = await screen.findByRole("heading", { name: "Courses you’re working in" });
    expect(section).toBeVisible();
    const courses = within(
      screen.getByRole("list", { name: "Courses you’re working in" }),
    ).getAllByRole("link");
    expect(courses.map((link) => link.getAttribute("href"))).toEqual([
      `/courses/${DATA}`,
      `/courses/${WAVES}`,
    ]);
    expect(courses[0]).toHaveTextContent("Data Structures");
    expect(courses[0]).toHaveTextContent("Last worked on");
  });

  it("leaves the courses out when none has been worked in", async () => {
    setup();
    await screen.findByRole("heading", { name: "Pick up where you left off" });
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/course-activity")),
      ).toBe(true),
    );
    expect(screen.queryByRole("heading", { name: "Courses you’re working in" })).toBeNull();
  });

  it("never asks for the courses of someone Courses are not for", async () => {
    me = { ...STUDENT, role: "researcher", university: null, major: null };
    setup();
    await screen.findByRole("heading", { name: "Pick up where you left off" });
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/me"))).toBe(true),
    );
    expect(
      fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/course-activity")),
    ).toBe(false);
    expect(screen.queryByRole("heading", { name: "Courses you’re working in" })).toBeNull();
    // The rest of the page is untouched by it.
    expect(screen.getByText("4 days in a row")).toBeInTheDocument();
  });

  it("invites a Max student with no task to set one up, and stays quiet once one stands", async () => {
    dashboard = () => json(200, basic({ access: "full" }));
    setup();
    expect(await screen.findByText("Hand off work that keeps going")).toBeVisible();
    expect(screen.getByRole("link", { name: "Set up a task" })).toHaveAttribute(
      "href",
      "/tasks/new",
    );
  });

  it("says nothing about tasks when a Max student's tasks are quiet", async () => {
    dashboard = () => json(200, basic({ access: "full" }));
    taskCapabilities = () =>
      json(200, { max_standing: 50, standing: 2, monitoring_check_credits: "0" });
    setup();
    await screen.findByRole("heading", { name: "Pick up where you left off" });
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/capabilities/tasks")),
      ).toBe(true),
    );
    expect(screen.queryByRole("heading", { name: "Up next" })).toBeNull();
  });

  it("says a broken streak plainly, with the last day studied and no count of zero", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          streak: { days: 0, last_active_day: "2026-11-20", active_today: false },
          activity: { today: "2026-12-10", since: "2026-10-09", days: ["2026-11-20"] },
        }),
      );
    setup();
    expect(await screen.findByText("You last studied on November 20.")).toBeInTheDocument();
    expect(screen.queryByText(/in a row/)).toBeNull();
    expect(screen.queryByText("Through yesterday.")).toBeNull();
  });

  it("says a streak through yesterday without pressing about today", async () => {
    dashboard = () =>
      json(200, basic({ streak: { days: 3, last_active_day: "2026-12-09", active_today: false } }));
    setup();
    expect(await screen.findByText("3 days in a row")).toBeInTheDocument();
    expect(screen.getByText("Through yesterday.")).toBeInTheDocument();
  });

  it("leaves the weeks out when there is no study day in them", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          streak: { days: 0, last_active_day: "2026-06-01", active_today: false },
          activity: { today: "2026-12-10", since: "2026-10-09", days: [] },
        }),
      );
    setup();
    expect(await screen.findByText("You last studied on June 1.")).toBeInTheDocument();
    expect(screen.queryByText("Days you studied, by week")).toBeNull();
  });

  it("invites a new student to start, instead of showing empty sections", async () => {
    dashboard = () =>
      json(
        200,
        basic({
          streak: { days: 0, last_active_day: null, active_today: false },
          recent_threads: [],
          activity: { today: "2026-12-10", since: "2026-10-09", days: [] },
          latest_recap: null,
        }),
      );
    setup();
    expect(
      await screen.findByRole("heading", { name: "Your studying, in one place" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Start a conversation" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("heading", { name: "Your study days" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Your week" })).toBeNull();
    expect(await screen.findByRole("heading", { name: "Allowance" })).toBeVisible();
  });

  it("says when the first recap will come for a student who has studied but has none yet", async () => {
    dashboard = () => json(200, basic({ latest_recap: null }));
    setup();
    expect(
      await screen.findByText(
        "At the start of each week, a recap of the week before appears here, for any week you studied in.",
      ),
    ).toBeVisible();
  });

  it("tells an Idle student it is not in the plan, with the way to see plans", async () => {
    dashboard = () => json(403, { error: { code: "not_entitled", message: "Not in your plan." } });
    setup();
    expect(
      await screen.findByRole("heading", { name: "The Dashboard isn’t in your plan" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
  });

  it("says the plan no longer includes it when a later read is refused", async () => {
    setup();
    await screen.findByRole("heading", { name: "Pick up where you left off" });
    dashboard = () => json(403, { error: { code: "not_entitled", message: "Not in your plan." } });
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    expect(
      await screen.findByRole("heading", { name: "The Dashboard isn’t in your plan" }),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Pick up where you left off" })).toBeNull();
  });

  it("says how long ago from when it was read, so a row read again is never in the future", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const start = Date.parse("2026-12-10T09:00:00Z");
    vi.setSystemTime(start);
    setup();
    await screen.findByRole("heading", { name: "Pick up where you left off" });
    // An hour later, the student came back to the tab after using the conversation elsewhere.
    vi.setSystemTime(start + 3_600_000);
    dashboard = () =>
      json(
        200,
        basic({
          recent_threads: [
            {
              id: THREAD,
              title: "Thermodynamics, problem set 3",
              created_at: "2026-11-01T08:00:00Z",
              last_activity_at: new Date(start + 3_540_000).toISOString(),
            },
          ],
        }),
      );
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    expect(await screen.findByText("Last active 1 minute ago")).toBeInTheDocument();
  });

  it("says it is offline when it has nothing to show, rather than loading forever", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    onlineManager.setOnline(false);
    setup();
    expect(
      await screen.findByText("You’re offline. Your dashboard will load when you’re back online."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading your dashboard")).toBeNull();
  });

  it("keeps what it read while offline, with the time it was read", async () => {
    setup();
    await screen.findByRole("heading", { name: "Pick up where you left off" });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    window.dispatchEvent(new Event("offline"));
    expect(await screen.findByText(/You’re offline\. This is how things stood at/)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Pick up where you left off" })).toBeVisible();
  });

  it("tells a paused student nothing is lost, and leads to their plan", async () => {
    dashboard = () => json(403, { error: { code: "not_entitled", message: "Not in your plan." } });
    capabilities = () => json(200, planOf({ held_tier: "plus", status: "paused", dormant: true }));
    setup();
    expect(
      await screen.findByRole("heading", { name: "Your Dashboard is paused with your plan" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Plan and usage" })).toHaveAttribute("href", "/plan");
  });

  it("says a failure in place, with Try again and the reference", async () => {
    // A refusal the client does not retry on its own, so the page is what offers Try again.
    let failing = true;
    dashboard = () =>
      failing
        ? json(
            400,
            { error: { code: "invalid_request", message: null } },
            { "X-Correlation-ID": "ref-123" },
          )
        : json(200, basic());
    setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("Your dashboard couldn’t load.");
    expect(screen.getByText("ref-123")).toBeInTheDocument();
    failing = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Pick up where you left off" }),
    ).toBeVisible();
  });

  it("says it is loading while it reads", async () => {
    const held = Promise.withResolvers<Response>();
    const answer = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((input, init) =>
      urlOf(input).endsWith("/v1/dashboard")
        ? held.promise
        : (answer?.(input, init) ?? Promise.reject(new Error("no answer"))),
    );
    setup();
    expect(await screen.findByText("Loading your dashboard")).toBeInTheDocument();
    held.resolve(json(200, basic()));
    expect(
      await screen.findByRole("heading", { name: "Pick up where you left off" }),
    ).toBeVisible();
  });

  it("speaks Arabic with its own digits and leaves an English recap marked as English", async () => {
    setup("ar");
    expect(await screen.findByRole("heading", { name: "تابِع من حيث توقفت" })).toBeVisible();
    expect(dateline()).toHaveTextContent("الخميس، ١٠ ديسمبر");
    expect(screen.getByText("٤ أيام على التوالي")).toBeInTheDocument();
    expect(screen.getByText("You studied on four days, mostly thermodynamics.")).toHaveAttribute(
      "lang",
      "en",
    );
  });
});

describe("the Dashboard's rules", () => {
  it("leads a finding to its message, or to its task when it cannot be opened", () => {
    const finding = {
      task_id: WATCH,
      instruction: "x",
      finished_at: "2026-12-09T07:00:00Z",
      thread_id: THREAD,
      message_id: MESSAGE,
    };
    expect(findingHref(finding)).toBe(`/chat/${THREAD}?at=${MESSAGE}`);
    expect(findingHref({ ...finding, thread_id: null, message_id: null })).toBe(`/tasks/${WATCH}`);
  });

  it("calls a student new only when nothing of theirs is here", () => {
    const empty = dashboardSchema.parse(
      basic({
        streak: { days: 0, last_active_day: null, active_today: false },
        recent_threads: [],
        latest_recap: null,
      }),
    );
    expect(isNew(empty)).toBe(true);
    expect(isNew({ ...empty, cards_due: 1 })).toBe(false);
  });

  it("reads a dashboard from before courses, and a recap's courses where it has them", () => {
    const before = dashboardSchema.parse(basic());
    expect(before.courses_due).toEqual([]);
    expect(before.latest_recap?.facts?.courses).toEqual([]);
    const withCourses = dashboardSchema.parse(
      basic({
        latest_recap: {
          ...basic().latest_recap,
          facts: { ...basic().latest_recap.facts, courses: ["Data Structures"] },
        },
        upcoming_deadlines: [
          { task_id: TASK, instruction: "Final", due_at: "2026-12-14T09:00:00Z" },
        ],
      }),
    );
    expect(withCourses.latest_recap?.facts?.courses).toEqual(["Data Structures"]);
    expect(withCourses.upcoming_deadlines[0]?.course).toBeNull();
  });

  it("keeps a recap whose facts it cannot read, without them", () => {
    const parsed = dashboardSchema.parse(
      basic({ latest_recap: { ...basic().latest_recap, facts: { days: "four" }, language: null } }),
    );
    expect(parsed.latest_recap?.facts).toBeNull();
    expect(parsed.latest_recap?.summary).toBe("You studied on four days, mostly thermodynamics.");
  });
});
