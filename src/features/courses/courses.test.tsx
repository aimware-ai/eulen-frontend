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
import { Toaster } from "../../components/toast/Toaster";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { isolate } from "../../lib/i18n/isolate";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { ME_KEY, type Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ onSignOut: () => () => undefined }) }));
const startAsking = vi.fn<(words: string, scope: unknown) => void>();
// The Library's row actions can start a chat from an item, through the drafts the app provides.
vi.mock("../drafts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../drafts")>()),
  useDraftActions: () => ({ update: vi.fn<() => void>() }),
  useStartAsking: () => startAsking,
}));

// Hashing runs in a worker, which jsdom has none of.
vi.mock("../attachments/hash", () => ({
  UnreadableFileError: class UnreadableFileError extends Error {},
  hashFile: () => Promise.resolve("a".repeat(64)),
}));

const { CoursesScreen } = await import("./CoursesScreen");
const { CourseScreen } = await import("./CourseScreen");
const { LibraryI18n } = await import("../library/LibraryI18n");
const { ItemMenu } = await import("../library/ItemMenu");

/** Made-up catalogue entries: test data, never a real university's. */
const NORTHFIELD = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e60",
  name_en: "Northfield University",
  name_ar: "جامعة نورثفيلد",
};
const SOUTHVALE = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e61",
  name_en: "Southvale College",
  name_ar: "كلية ساوثفيل",
};
const CELLS = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e70",
  code: "BIO 101",
  name_en: "Cell biology",
  name_ar: "علم الخلية",
  university: NORTHFIELD,
  withdrawn: false,
};
const GENETICS = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e71",
  code: null,
  name_en: "Genetics",
  name_ar: "علم الوراثة",
  university: NORTHFIELD,
  withdrawn: false,
};
const OPTICS = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e72",
  code: "PHY 230",
  name_en: "Optics",
  name_ar: "البصريات",
  university: SOUTHVALE,
  withdrawn: true,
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
  university: { id: NORTHFIELD.id, name: "Northfield University" },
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

/** `GET /v1/capabilities` in the backend's shape: Idle, or Max with tasks. */
function plan(max: boolean) {
  return {
    tier: max ? "max" : "idle",
    held_tier: max ? "max" : "idle",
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
      agent_tasks: max,
    },
    reasoning: { levels: ["none"], default: "none" },
    tiers: {},
    plans: [],
    default_interval: "year",
  };
}

const fetchMock = vi.fn<typeof fetch>();
type Handler = (url: URL, init: RequestInit) => Response | undefined;
let handlers: Handler[] = [];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): URL {
  return new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
}

/** Answers GET `path` (without its query) with `answer`. */
function on(path: string, answer: (url: URL) => Response) {
  handlers.push((url) => (url.pathname === path ? answer(url) : undefined));
}

/** Answers `method` on `path` with `answer`, before any answer given to that path alone. */
function onMethod(method: string, path: string, answer: (init: RequestInit) => Response) {
  handlers.unshift((url, init) =>
    url.pathname === path && (init.method ?? "GET") === method ? answer(init) : undefined,
  );
}

/** `GET /v1/usage` on Idle, before or after its one answer. */
function freeUsage(session_used: boolean) {
  const pool = {
    remaining_5h: "0",
    remaining_5d: "0",
    capacity_5h: "0",
    capacity_5d: "0",
    fraction_remaining: "0",
    near: false,
  };
  return {
    general: { pool: "general", ...pool },
    web_search: { pool: "web_search", ...pool },
    overage_credits: "0",
    free_allowance: { session_used },
  };
}

/** Requests made to `path`, with their queries. */
function requested(path: string): URL[] {
  return fetchMock.mock.calls.map(([input]) => urlOf(input)).filter((url) => url.pathname === path);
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
  // The course's files are a virtual list, which draws rows only where there is height.
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
  vi.stubGlobal("ResizeObserver", StillObserver);
  handlers = [];
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    for (const handler of handlers) {
      const answer = handler(url, init ?? {});
      if (answer !== undefined) return Promise.resolve(answer);
    }
    // No exam saved, unless a test serves some.
    if (url.pathname === "/v1/exams") return Promise.resolve(json(200, []));
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  setDeviceLocale("en");
});

function setup(Screen: () => ReactElement, me: Me = ME, locale: "en" | "ar" = "en", path = "/") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, me);
  const router = createRouter({
    routeTree: createRootRoute({ component: Screen }),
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

describe("CoursesScreen", () => {
  it("lists the study plan by year and semester, each course a link to its page", async () => {
    on("/v1/courses/mine", () =>
      json(200, [
        { course: CELLS, year: 1, semester: 1 },
        { course: GENETICS, year: 2, semester: null },
      ]),
    );
    setup(CoursesScreen);
    expect(
      await screen.findByText(
        `From the study plan of ${isolate("Biology")} at ${isolate("Northfield University")}.`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Semester 1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cell biology/ })).toHaveAttribute(
      "href",
      `/courses/${CELLS.id}`,
    );
    expect(screen.getByText("BIO 101")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Year 2" }));
    expect(await screen.findByRole("link", { name: "Genetics" })).toBeInTheDocument();
  });

  it("opens the plan at the student's own year, and says it is theirs", async () => {
    on("/v1/courses/mine", () =>
      json(200, [
        { course: CELLS, year: 1, semester: 1 },
        { course: GENETICS, year: 2, semester: 1, elective: true },
      ]),
    );
    setup(CoursesScreen, { ...ME, academic_year: 2 });
    const theirs = await screen.findByRole("button", { name: "Year 2 · your year" });
    expect(theirs).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /Genetics.*Elective/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Year 1" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByRole("link", { name: /Cell biology/ })).toBeNull();
  });

  it("keeps what a plan places in no year apart: what it asks for, and what it offers", async () => {
    on("/v1/courses/mine", () =>
      json(200, [
        { course: GENETICS, year: null, semester: null, elective: true },
        { course: CELLS, year: null, semester: null, elective: false },
      ]),
    );
    setup(CoursesScreen, { ...ME, academic_year: 3 });
    expect(await screen.findByRole("button", { name: "Required courses" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("button", { name: "Electives" })).toBeInTheDocument();
  });

  it("gives a lecturer their university's courses to search, and the others when asked", async () => {
    on("/v1/courses", () => json(200, [CELLS]));
    setup(CoursesScreen, { ...ME, role: "lecturer", major: null });
    expect(await screen.findByRole("heading", { name: "Courses you teach" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your courses" })).toBeNull();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search courses" }), "cell");
    await screen.findByRole("link", { name: /Cell biology/ });
    expect(requested("/v1/courses").at(-1)?.searchParams.get("university_id")).toBe(NORTHFIELD.id);
    await userEvent.click(screen.getByRole("checkbox", { name: "Search other universities too" }));
    await waitFor(() =>
      expect(requested("/v1/courses").at(-1)?.searchParams.has("university_id")).toBe(false),
    );
  });

  it("puts the courses being worked in above the plan, latest first", async () => {
    on("/v1/courses/mine", () => json(200, [{ course: GENETICS, year: 1, semester: 1 }]));
    on("/v1/course-activity", () =>
      json(200, [
        { course: OPTICS, last_activity_at: "2026-12-20T09:00:00Z" },
        { course: CELLS, last_activity_at: "2026-12-19T09:00:00Z" },
      ]),
    );
    setup(CoursesScreen);
    const active = await screen.findByRole("region", { name: "Courses you’re working in" });
    expect(within(active).getAllByRole("link")[0]).toHaveAttribute("href", `/courses/${OPTICS.id}`);
    expect(within(active).getAllByRole("link")).toHaveLength(2);
    const planned = screen.getByRole("heading", { name: "Your courses" });
    expect(active.compareDocumentPosition(planned)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("leaves the courses being worked in out entirely when there are none", async () => {
    on("/v1/courses/mine", () => json(200, [{ course: CELLS, year: 1, semester: 1 }]));
    on("/v1/course-activity", () => json(200, []));
    setup(CoursesScreen);
    await screen.findByRole("link", { name: /Cell biology/ });
    await waitFor(() => expect(requested("/v1/course-activity")).toHaveLength(1));
    expect(screen.queryByText("Courses you’re working in")).toBeNull();
  });

  it("takes a researcher home, and reads no course for them", async () => {
    const { router } = setup(CoursesScreen, { ...ME, role: "researcher" }, "en", "/courses");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(fetchMock.mock.calls.filter(([input]) => urlOf(input).pathname !== "/v1/me")).toEqual(
      [],
    );
  });

  it("asks for a university and major before a plan, and never reads one without them", async () => {
    setup(CoursesScreen, { ...ME, major: null });
    expect(
      await screen.findByRole("heading", { name: "Choose your university and major" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open your profile" })).toHaveAttribute(
      "href",
      "/settings#profile",
    );
    expect(requested("/v1/courses/mine")).toHaveLength(0);
  });

  it("tells a student whose university is not listed that search is what there is", async () => {
    setup(CoursesScreen, { ...ME, university: null, major: null, university_unlisted: true });
    expect(
      await screen.findByRole("heading", { name: "Your university’s plan isn’t here" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Search below for any course you take/)).toBeVisible();
    expect(screen.getByRole("searchbox")).toBeVisible();
    expect(requested("/v1/courses/mine")).toHaveLength(0);
  });

  it("says a plan with no courses honestly, and still offers the search", async () => {
    on("/v1/courses/mine", () => json(200, []));
    setup(CoursesScreen);
    expect(
      await screen.findByRole("heading", { name: "No courses are listed for your major yet" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search courses" })).toBeInTheDocument();
  });

  it("finds any course by what was typed, with its university, once typing settles", async () => {
    on("/v1/courses/mine", () => json(200, []));
    on("/v1/courses", () => json(200, [OPTICS]));
    setup(CoursesScreen);
    await userEvent.type(
      await screen.findByRole("searchbox", { name: "Search courses" }),
      "optics",
    );
    const list = await screen.findByRole("list", { name: "Find any course" });
    expect(within(list).getByRole("link", { name: /Optics/ })).toHaveAttribute(
      "href",
      `/courses/${OPTICS.id}`,
    );
    expect(within(list).getByText("PHY 230 · Southvale College")).toBeInTheDocument();
    expect(within(list).getByText("No longer offered")).toBeInTheDocument();
    // One search for what settled, not one per key.
    expect(requested("/v1/courses").map((url) => url.searchParams.get("q"))).toEqual(["optics"]);
  });

  it("says when a search finds nothing, and when it failed, with Try again", async () => {
    on("/v1/courses/mine", () => json(200, []));
    let failing = false;
    on("/v1/courses", () =>
      failing ? json(500, { error: { code: "internal", message: null } }) : json(200, []),
    );
    setup(CoursesScreen);
    const field = await screen.findByRole("searchbox", { name: "Search courses" });
    await userEvent.type(field, "zzz");
    expect(await screen.findByText(`No course matches “${isolate("zzz")}”.`)).toBeInTheDocument();
    failing = true;
    await userEvent.type(field, "q");
    const alert = await screen.findByRole("alert", {}, { timeout: 5000 });
    expect(alert).toHaveTextContent("Couldn’t search the courses");
    failing = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(`No course matches “${isolate("zzzq")}”.`)).toBeInTheDocument();
  });

  it("shows the catalogue's Arabic names in Arabic", async () => {
    setDeviceLocale("ar");
    on("/v1/courses/mine", () => json(200, [{ course: CELLS, year: 1, semester: 2 }]));
    setup(CoursesScreen, { ...ME, preferred_language: "ar" }, "ar");
    expect(await screen.findByRole("link", { name: /علم الخلية/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "مقرراتك" })).toBeInTheDocument();
  });
});

/** Serves everything a course page reads for `course`, empty, on `max` or Idle. */
function serveCourse(course: { id: string } & Record<string, unknown>, max = false) {
  on(`/v1/courses/${course.id}`, () => json(200, course));
  on("/v1/capabilities", () => json(200, plan(max)));
  on(`/v1/courses/${course.id}/reading-position`, () => json(200, { position: null }));
  on("/v1/course-activity", () => json(200, []));
  on("/v1/courses/mine", () => json(200, []));
  on("/v1/capabilities/attachments", () =>
    json(200, {
      accepted: [{ mime: "application/pdf", extensions: [".pdf"], max_bytes: 50_000_000 }],
      max_per_message: 10,
    }),
  );
  on("/v1/library/items", () => json(200, []));
  on("/v1/card-sets", () => json(200, []));
  on("/v1/card-reviews/due", () => json(200, { cards: [], total_due: 0 }));
  on("/v1/threads", () => json(200, { threads: [], next_cursor: null }));
  on("/v1/tasks", () => json(200, []));
}

const MIDTERM = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e90",
  title: "Midterm",
  course: { id: CELLS.id, code: "BIO 101", name_en: "Cell biology", name_ar: "علم الخلية" },
  on_date: "2027-01-14",
  at_time: "09:00:00",
  timezone: "Asia/Amman",
  days_left: 9,
};
const PAST = {
  ...MIDTERM,
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e91",
  title: "Quiz one",
  at_time: null,
  on_date: "2026-11-02",
  days_left: -64,
};

/** What was sent to `path` by `method`, bodies parsed. */
function sent(method: string, path: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([input, init]) => urlOf(input).pathname === path && init?.method === method)
    .map(([, init]) => (typeof init?.body === "string" ? JSON.parse(init.body) : null));
}

const page = `/v1/courses/${CELLS.id}`;
const show = (me: Me = ME, locale: "en" | "ar" = "en") =>
  setup(() => <CourseScreen courseId={CELLS.id} />, me, locale);
const step = () => screen.findByRole("region", { name: "Next step" });
const cards = (total_due: number, total_new: number) => {
  onMethod("GET", "/v1/card-reviews/due", () => json(200, { cards: [], total_due, total_new }));
};
const cardSet = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e90",
  title: "Organelles",
  kind: "flashcards",
  created_by: "student",
  course_id: CELLS.id,
  card_count: 9,
  due_count: 0,
  new_count: 7,
  created_at: "2026-12-01T09:00:00Z",
};
const item = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4ea0",
  kind: "upload",
  title: "Lecture 4.pdf",
  course_ids: [CELLS.id],
  created_at: "2026-12-01T09:00:00Z",
  updated_at: "2026-12-01T09:00:00Z",
};
const inCourse = (course: string) => `/v1/library/items/${item.id}/courses/${course}`;
const reading = (position: unknown) => {
  onMethod("GET", `${page}/reading-position`, () => json(200, { position }));
};

const examIn = (...days: number[]) => {
  const listed = days.map((days_left) => ({ ...MIDTERM, days_left }));
  onMethod("GET", "/v1/exams", () => json(200, listed));
};
const examCards = (coming_due: number, not_started: number) => {
  onMethod("GET", `/v1/card-reviews/exam/${MIDTERM.id}`, () =>
    json(200, { cards: [], coming_due, not_started }),
  );
};
const stepLink = async (name: string) => within(await step()).getByRole("link", { name });

/** Adds a file the Library already holds, in the courses `held`. */
async function addExisting(held: string[]) {
  serveCourse(CELLS);
  onMethod("POST", "/v1/library/items/upload", () =>
    json(200, { ...item, course_ids: held, existing: true, upload: null }),
  );
  onMethod("PUT", inCourse(CELLS.id), () =>
    json(200, { ...item, course_ids: [...held, CELLS.id] }),
  );
  show();
  await screen.findByRole("heading", { level: 3, name: "Your materials" });
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  await waitFor(() => expect(input).toBeEnabled());
  await userEvent.upload(input, new File(["x"], "Notes.pdf", { type: "application/pdf" }));
  const words = await screen.findByText(/already in/);
  return words.closest("output")!;
}

const usage = (session_used: boolean) =>
  onMethod("GET", "/v1/usage", () => json(200, freeUsage(session_used)));

describe("CourseScreen", () => {
  it("gathers the course's work, each part read for this course only", async () => {
    serveCourse(CELLS);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    expect(await screen.findByRole("heading", { level: 2, name: "Cell biology" })).toBeVisible();
    expect(screen.getByText("علم الخلية")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask about this course" })).toHaveAttribute(
      "href",
      `/?course=${CELLS.id}`,
    );
    expect(screen.getByRole("link", { name: "All courses" })).toHaveAttribute("href", "/courses");
    for (const part of ["Your materials", "Flashcards", "Conversations", "Exam preparation"]) {
      expect(await screen.findByRole("heading", { level: 3, name: part })).toBeInTheDocument();
    }
    expect(await screen.findByText("Conversations about this course show here.")).toBeVisible();
    expect(screen.getByRole("link", { name: "New set" })).toHaveAttribute(
      "href",
      `/cards/new?course=${CELLS.id}`,
    );
    await waitFor(() => {
      for (const path of ["/v1/library/items", "/v1/card-sets", "/v1/threads"]) {
        expect(requested(path).at(-1)?.searchParams.get("course_id")).toBe(CELLS.id);
      }
    });
  });

  it("says exam preparation is part of Max on another plan", async () => {
    serveCourse(CELLS);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    expect(await screen.findByText("Exam preparation is part of Max.")).toBeVisible();
    expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
    expect(requested("/v1/tasks")).toHaveLength(0);
  });

  it("sets up exam preparation for the course on Max", async () => {
    serveCourse(CELLS, true);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    expect(await screen.findByRole("link", { name: "Prepare for an exam" })).toHaveAttribute(
      "href",
      `/tasks/new?course=${CELLS.id}`,
    );
    await waitFor(() =>
      expect(requested("/v1/tasks").at(-1)?.searchParams.get("course_id")).toBe(CELLS.id),
    );
  });

  it("shows what the university publishes of the course, and only that", async () => {
    serveCourse({
      ...CELLS,
      credit_hours: 3,
      prerequisites: [
        { id: GENETICS.id, code: null, name_en: "Genetics", name_ar: "علم الوراثة" },
        { id: null, code: "CHE 101", name_en: null, name_ar: null },
      ],
      outline: {
        description_en: "How cells are built and work.",
        description_ar: null,
        topics: ["Membranes", "Mitosis"],
        outcomes: [],
        textbooks: [],
        assessment: [{ name: "Final exam", percent: "50" }],
        source_url: "https://northfield.test/bio101",
      },
    });
    setup(() => <CourseScreen courseId={CELLS.id} />);
    expect(await screen.findByRole("heading", { name: "About this course" })).toBeVisible();
    expect(screen.getByText("3 credit hours")).toBeVisible();
    expect(screen.getByText("How cells are built and work.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Genetics" })).toHaveAttribute(
      "href",
      `/courses/${GENETICS.id}`,
    );
    expect(screen.getByText("CHE 101")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "How it’s marked" }));
    expect(await screen.findByText(`${isolate("Final exam")}: 50%`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Books" })).toBeNull();
    expect(screen.getByRole("link", { name: /The university’s page/ })).toHaveAttribute(
      "href",
      "https://northfield.test/bio101",
    );
  });

  const WITH_TOPICS = {
    ...CELLS,
    outline: {
      description_en: null,
      description_ar: null,
      topics: ["Membranes", "Mitosis"],
      outcomes: [],
      textbooks: [],
      assessment: [],
      source_url: null,
    },
  };

  it("starts a question from a topic, narrowed to the course and unsent", async () => {
    startAsking.mockClear();
    serveCourse(WITH_TOPICS);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    await userEvent.click(await screen.findByRole("button", { name: "Topics" }));
    await userEvent.click(await screen.findByRole("button", { name: "Mitosis" }));
    expect(screen.queryByRole("menuitem", { name: "Write exam questions" })).toBeNull();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Quiz me" }));
    expect(startAsking).toHaveBeenCalledWith(
      "Quiz me on “Mitosis”, one question at a time.",
      expect.objectContaining({
        kind: "course",
        items: [expect.objectContaining({ id: CELLS.id })],
      }),
      undefined,
    );
  });

  it("has a student explain a topic or an outcome, with Teach-back chosen", async () => {
    startAsking.mockClear();
    serveCourse({
      ...WITH_TOPICS,
      outline: { ...WITH_TOPICS.outline, outcomes: ["Draw a cell and name its parts"] },
    });
    setup(() => <CourseScreen courseId={CELLS.id} />);
    await userEvent.click(await screen.findByRole("button", { name: "What it teaches" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Draw a cell and name its parts" }),
    );
    // An outcome is a thing to do, not one to have explained.
    expect(screen.queryByRole("menuitem", { name: "Ask about this" })).toBeNull();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Explain it to Eulen" }));
    expect(startAsking).toHaveBeenCalledWith(
      expect.stringContaining("I’ll explain “Draw a cell and name its parts”"),
      expect.objectContaining({ kind: "course" }),
      { study_method: "teach-back" },
    );
  });

  it("offers a lecturer exam questions on a topic, never a quiz of their own", async () => {
    startAsking.mockClear();
    serveCourse(WITH_TOPICS, true);
    setup(() => <CourseScreen courseId={CELLS.id} />, { ...ME, role: "lecturer", major: null });
    await userEvent.click(await screen.findByRole("button", { name: "Topics" }));
    await userEvent.click(await screen.findByRole("button", { name: "Membranes" }));
    expect(screen.queryByRole("menuitem", { name: "Quiz me" })).toBeNull();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Write exam questions" }));
    expect(startAsking).toHaveBeenCalledWith(
      "Write exam questions on “Membranes”, with model answers.",
      expect.anything(),
      undefined,
    );
  });

  it("goes over the course's missed cards, and says nothing with none", async () => {
    serveCourse(CELLS);
    on("/v1/card-reviews/missed", () => json(200, { cards: [], total: 3 }));
    setup(() => <CourseScreen courseId={CELLS.id} />);
    expect(await screen.findByRole("link", { name: "Go over them" })).toHaveAttribute(
      "href",
      `/cards/review?course=${CELLS.id}&missed=true`,
    );
    expect(requested("/v1/card-reviews/missed").at(-1)?.searchParams.get("course_id")).toBe(
      CELLS.id,
    );
  });

  it("offers a lecturer to write the course's exam, never to prepare for it", async () => {
    serveCourse(CELLS, true);
    setup(() => <CourseScreen courseId={CELLS.id} />, { ...ME, role: "lecturer", major: null });
    expect(await screen.findByRole("link", { name: "Write an exam" })).toHaveAttribute(
      "href",
      `/?course=${CELLS.id}&start=exam`,
    );
    expect(screen.queryByRole("heading", { name: "Exam preparation" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "About this course" })).toBeNull();
  });

  it("still opens a withdrawn course, and says so", async () => {
    serveCourse(OPTICS);
    setup(() => <CourseScreen courseId={OPTICS.id} />);
    expect(
      await screen.findByText("This course is no longer offered. What you filed here stays."),
    ).toBeVisible();
    expect(screen.getByText("No longer offered")).toBeInTheDocument();
  });

  it("says a course the catalogue does not hold is not there", async () => {
    setup(() => <CourseScreen courseId={CELLS.id} />);
    expect(
      await screen.findByRole("heading", { name: "This course isn’t in the catalogue" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("puts the plan's year and semester in the header only when the plan states them", async () => {
    serveCourse({ ...CELLS, credit_hours: 3 });
    onMethod("GET", "/v1/courses/mine", () =>
      json(200, [{ course: CELLS, year: 2, semester: null }]),
    );
    show();
    expect(await screen.findByText("Year 2")).toBeVisible();
    expect(screen.queryByText(/Semester/)).toBeNull();
  });

  it("says no year for a course outside the plan", async () => {
    serveCourse({ ...CELLS, credit_hours: 3 });
    onMethod("GET", "/v1/courses/mine", () =>
      json(200, [{ course: GENETICS, year: 2, semester: 1 }]),
    );
    show();
    expect(await screen.findByText("3 credit hours")).toBeVisible();
    await waitFor(() => expect(requested("/v1/courses/mine")).toHaveLength(1));
    expect(screen.queryByText("Year 2")).toBeNull();
  });

  it("switches between the courses being worked in, and hides the switcher with no other", async () => {
    serveCourse(CELLS);
    onMethod("GET", "/v1/course-activity", () =>
      json(200, [
        { course: CELLS, last_activity_at: "2026-12-20T09:00:00Z" },
        { course: OPTICS, last_activity_at: "2026-12-19T09:00:00Z" },
      ]),
    );
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Switch course" }));
    const choices = await screen.findAllByRole("menuitem");
    expect(choices).toHaveLength(1);
    expect(choices[0]).toHaveAttribute("href", `/courses/${OPTICS.id}`);
  });

  it("has no switcher when this is the only course worked in", async () => {
    serveCourse(CELLS);
    onMethod("GET", "/v1/course-activity", () =>
      json(200, [{ course: CELLS, last_activity_at: "2026-12-20T09:00:00Z" }]),
    );
    show();
    await screen.findByRole("heading", { level: 2, name: "Cell biology" });
    await waitFor(() => expect(requested("/v1/course-activity")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Switch course" })).toBeNull();
  });

  describe("next step", () => {
    const left = { item_id: item.id, title: "Lecture 4", page: 12, page_count: 30 };

    it("leads with an exam that is close, over cards and reading, and reviews for it", async () => {
      serveCourse(CELLS, true);
      examIn(-3, 4, 9);
      examCards(3, 7);
      cards(3, 7);
      reading(left);
      show();
      expect(await step()).toHaveTextContent("Exam in 4 days");
      expect(await stepLink("Review for this exam")).toHaveAttribute(
        "href",
        `/cards/review?course=${CELLS.id}&exam=${MIDTERM.id}`,
      );
    });

    it("sets up Max's preparation for its day and time where the exam has no cards", async () => {
      serveCourse(CELLS, true);
      examIn(1);
      examCards(0, 0);
      show();
      expect(await step()).toHaveTextContent("Exam tomorrow");
      expect(await stepLink("Prepare for an exam")).toHaveAttribute(
        "href",
        `/tasks/new?course=${CELLS.id}&date=2027-01-14&time=09:00`,
      );
    });

    it("asks about the course on another plan, or writes cards once the free answer is used", async () => {
      serveCourse(CELLS);
      usage(false);
      examIn(0);
      examCards(0, 0);
      show();
      expect(await step()).toHaveTextContent("Exam today");
      expect(await stepLink("Ask about this course")).toHaveAttribute(
        "href",
        `/?course=${CELLS.id}`,
      );
      cleanup();
      usage(true);
      show();
      expect(await stepLink("New set")).toHaveAttribute("href", `/cards/new?course=${CELLS.id}`);
    });

    it("has a lecturer write the exam that is close", async () => {
      serveCourse(CELLS, true);
      examIn(4);
      show({ ...ME, role: "lecturer", major: null });
      expect(await stepLink("Write an exam")).toHaveAttribute(
        "href",
        `/?course=${CELLS.id}&start=exam`,
      );
    });

    it("goes over missed cards after what is due, before anything new", async () => {
      serveCourse(CELLS);
      cards(0, 7);
      on("/v1/card-reviews/missed", () => json(200, { cards: [], total: 2 }));
      show();
      expect(await stepLink("Go over them")).toHaveAttribute(
        "href",
        `/cards/review?course=${CELLS.id}&missed=true`,
      );
      cleanup();
      cards(3, 7);
      show();
      expect(await step()).toHaveTextContent("3 cards are due");
    });

    it("lets due cards lead while the exam is over two weeks off, or its date cannot be read", async () => {
      serveCourse(CELLS);
      examIn(15);
      cards(3, 7);
      show();
      expect(await step()).toHaveTextContent("3 cards are due");
      cleanup();
      onMethod("GET", "/v1/exams", () =>
        json(400, { error: { code: "invalid_request", message: null } }),
      );
      show();
      expect(await step()).toHaveTextContent("3 cards are due");
    });

    it("words the days to an exam in Arabic", async () => {
      serveCourse(CELLS);
      examIn(2);
      examCards(0, 0);
      setDeviceLocale("ar");
      show({ ...ME, preferred_language: "ar" }, "ar");
      expect(await screen.findByText("الامتحان بعد يومين")).toBeVisible();
    });

    it("leads with due cards, over new ones and reading", async () => {
      serveCourse(CELLS);
      cards(3, 7);
      reading(left);
      show();
      const line = await step();
      expect(line).toHaveTextContent("3 cards are due");
      expect(within(line).getByRole("link", { name: "Review due cards" })).toHaveAttribute(
        "href",
        `/cards/review?course=${CELLS.id}`,
      );
    });

    it("then offers new cards, in the set that holds them", async () => {
      serveCourse(CELLS);
      cards(0, 7);
      onMethod("GET", "/v1/card-sets", () => json(200, [cardSet]));
      reading(left);
      show();
      const line = await step();
      expect(line).toHaveTextContent("7 cards not studied yet");
      expect(within(line).getByRole("link", { name: "Start studying" })).toHaveAttribute(
        "href",
        `/cards/${cardSet.id}/study?scope=all`,
      );
      // The set's own row and the part's line say it too.
      const list = screen.getByRole("region", { name: "Flashcards" });
      expect(within(list).getAllByText("7 cards not studied yet")).toHaveLength(2);
    });

    it("then the page a file was left at", async () => {
      serveCourse(CELLS);
      reading(left);
      show();
      const line = await step();
      expect(line).toHaveTextContent("Continue ⁨Lecture 4⁩ from page 12");
      expect(within(line).getByRole("link", { name: "Continue reading" })).toHaveAttribute(
        "href",
        `/read/library/${item.id}?page=12`,
      );
    });

    it("skips a source that failed and shows the next that applies", async () => {
      serveCourse(CELLS);
      onMethod("GET", "/v1/card-reviews/due", () =>
        json(400, { error: { code: "invalid_request", message: null } }),
      );
      reading(left);
      show();
      expect(await step()).toHaveTextContent("Continue ⁨Lecture 4⁩ from page 12");
    });

    it("is absent when nothing applies", async () => {
      serveCourse(CELLS);
      show();
      await screen.findByRole("heading", { level: 2, name: "Cell biology" });
      await waitFor(() => expect(document.querySelector(".eulen-course-next")).toBeNull());
      expect(screen.queryByText("Next step")).toBeNull();
    });
  });

  describe("documents", () => {
    const essay = {
      id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4eb0",
      kind: "doc",
      title: "Essay on cells",
      updated_at: "2026-12-10T09:00:00Z",
      course_id: CELLS.id,
    };

    it("lists the course's documents, each a link to it", async () => {
      serveCourse(CELLS);
      on("/v1/documents", () => json(200, [essay]));
      show();
      expect(await screen.findByRole("link", { name: /Essay on cells/ })).toHaveAttribute(
        "href",
        `/writer/${essay.id}`,
      );
      expect(requested("/v1/documents").at(-1)?.searchParams.get("course_id")).toBe(CELLS.id);
    });
  });

  describe("files", () => {
    it.each([
      ["another course", [OPTICS.id]],
      ["no course", []],
    ])("adds a file the Library already holds, in %s, and says so", async (_, held) => {
      const notice = await addExisting(held);
      expect(notice).toHaveTextContent(
        "Notes.pdf was already in your Library, and is now in this course.",
      );
      expect(sent("PUT", inCourse(CELLS.id))).toHaveLength(1);
      expect(within(notice).getByRole("link", { name: "Open" })).toBeVisible();
    });

    it("says a file already in this course is here, and writes nothing", async () => {
      const notice = await addExisting([OPTICS.id, CELLS.id]);
      expect(notice).toHaveTextContent("Notes.pdf is already in this course. Nothing changed.");
      expect(sent("PUT", inCourse(CELLS.id))).toEqual([]);
    });

    it("takes a file out of this course only, and never deletes it", async () => {
      serveCourse(CELLS);
      const both = { ...item, course_ids: [OPTICS.id, CELLS.id] };
      let filed = true;
      onMethod("GET", "/v1/library/items", () => json(200, filed ? [both] : []));
      onMethod("DELETE", inCourse(CELLS.id), () => {
        filed = false;
        return json(200, { ...item, course_ids: [OPTICS.id] });
      });
      show();
      await userEvent.click(await screen.findByRole("button", { name: /^More for/ }));
      expect(await screen.findByRole("menuitem", { name: "Add to a course" })).toBeVisible();
      expect(screen.queryByRole("menuitem", { name: /Delete|Remove|Move/ })).toBeNull();
      await userEvent.click(screen.getByRole("menuitem", { name: "Take out of the course" }));
      await waitFor(() => expect(sent("DELETE", inCourse(CELLS.id))).toHaveLength(1));
      expect(sent("DELETE", `/v1/library/items/${item.id}`)).toEqual([]);
    });

    it("adds a file to one more course, showing the one it is in, and undoes just that", async () => {
      serveCourse(CELLS);
      on(`/v1/courses/${OPTICS.id}`, () => json(200, OPTICS));
      onMethod("GET", "/v1/library/items", () => json(200, [item]));
      onMethod("GET", "/v1/courses", () => json(200, [CELLS, OPTICS]));
      onMethod("PUT", inCourse(OPTICS.id), () =>
        json(200, { ...item, course_ids: [CELLS.id, OPTICS.id] }),
      );
      onMethod("DELETE", inCourse(OPTICS.id), () => json(200, item));
      setup(() => (
        <>
          <CourseScreen courseId={CELLS.id} />
          <Toaster />
        </>
      ));
      await userEvent.click(await screen.findByRole("button", { name: /^More for/ }));
      await userEvent.click(await screen.findByRole("menuitem", { name: "Add to a course" }));
      const picker = await screen.findByRole("dialog", { name: /^Choose a course for/ });
      await userEvent.type(within(picker).getByRole("searchbox"), "o");
      const here = await within(picker).findByRole("radio", { name: "Cell biology" });
      expect(here).toHaveAttribute("aria-disabled", "true");
      expect(within(picker).getByText(/^Already in this course/)).toBeVisible();
      await userEvent.click(within(picker).getByRole("radio", { name: "Optics" }));
      await userEvent.click(within(picker).getByRole("button", { name: "Add" }));
      await waitFor(() => expect(sent("PUT", inCourse(OPTICS.id))).toHaveLength(1));
      await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
      await waitFor(() => expect(sent("DELETE", inCourse(OPTICS.id))).toHaveLength(1));
    });

    it("lists a file's courses by name where it is in several, and takes it out of the one chosen", async () => {
      for (const course of [CELLS, OPTICS]) on(`/v1/courses/${course.id}`, () => json(200, course));
      const takeOut = vi.fn<(course: string) => Promise<void>>(() => Promise.resolve());
      setup(() => (
        <LibraryI18n>
          <ItemMenu
            title={item.title}
            filing={{
              id: item.id,
              title: item.title,
              courses: [CELLS.id, OPTICS.id],
              home: "library",
              add: () => Promise.resolve(),
              takeOut,
            }}
          />
        </LibraryI18n>
      ));
      await userEvent.click(await screen.findByRole("button", { name: /^More for/ }));
      await userEvent.click(await screen.findByRole("menuitem", { name: "Take out of a course" }));
      expect(await screen.findByRole("menuitem", { name: "Cell biology" })).toBeVisible();
      await userEvent.click(await screen.findByRole("menuitem", { name: "Optics" }));
      await waitFor(() => expect(takeOut.mock.calls).toEqual([[OPTICS.id]]));
    });
  });

  describe("the free plan's one answer", () => {
    it("says it is used before anything is tried, and offers neither asking nor adding", async () => {
      serveCourse(CELLS);
      usage(true);
      show();
      expect(await screen.findByText(/You’ve used your free answer/)).toBeVisible();
      expect(screen.getByRole("button", { name: "Ask about this course" })).toBeDisabled();
      expect(screen.queryByRole("link", { name: "Ask about this course" })).toBeNull();
      expect(
        screen.getByText("Adding files needs a plan now that your free answer is used."),
      ).toBeVisible();
    });

    it("says plainly what the free plan includes while it is unused", async () => {
      serveCourse(CELLS);
      usage(false);
      show();
      expect(
        await screen.findByText("Your free plan includes one answer, with the files it reads."),
      ).toBeVisible();
      expect(screen.getByRole("link", { name: "Ask about this course" })).toBeVisible();
    });
  });
});

describe("exam dates", () => {
  it("lists a course's exams on the free plan, with the cards to go through before each", async () => {
    on("/v1/exams", () => json(200, [PAST, MIDTERM]));
    on(`/v1/card-reviews/exam/${MIDTERM.id}`, () =>
      json(200, { cards: [], coming_due: 18, not_started: 42 }),
    );
    serveCourse(CELLS);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    const part = await screen.findByRole("region", { name: "Exam dates" });
    const [first, last] = await within(part).findAllByRole("listitem");
    expect(first).toHaveTextContent(/Midterm.*Jan 14, 2027.*9:00.*in 9 days/);
    expect(
      await within(part).findByText("18 cards come due before it, and you haven’t started 42."),
    ).toBeVisible();
    expect(
      within(part).getByRole("link", { name: "Review for this exam: Midterm" }),
    ).toHaveAttribute("href", `/cards/review?course=${CELLS.id}&exam=${MIDTERM.id}`);
    // One that is over comes last, says so, and is not something to prepare for.
    expect(last).toHaveTextContent(/Quiz one.*Nov 2, 2026.*Past/);
    expect(requested(`/v1/card-reviews/exam/${PAST.id}`)).toHaveLength(0);
    expect(requested("/v1/exams").at(-1)?.searchParams.get("course_id")).toBe(CELLS.id);
  });

  it("saves an exam for the course, asking for what is missing first", async () => {
    serveCourse(CELLS);
    setup(() => <CourseScreen courseId={CELLS.id} />, { ...ME, timezone: "Asia/Amman" });
    await userEvent.click(await screen.findByRole("button", { name: "Add an exam" }));
    const dialog = await screen.findByRole("dialog", { name: "Add an exam" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Say which exam it is.")).toBeVisible();
    expect(within(dialog).getByText("Choose the date.")).toBeVisible();
    expect(sent("POST", "/v1/exams")).toHaveLength(0);
  });

  it("changes an exam and removes one", async () => {
    let held = [MIDTERM];
    on("/v1/exams", () => json(200, held));
    on(`/v1/exams/${MIDTERM.id}`, () => json(200, { ...MIDTERM, title: "Final" }));
    serveCourse(CELLS);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    await userEvent.click(await screen.findByRole("button", { name: "Edit Midterm" }));
    let dialog = await screen.findByRole("dialog", { name: "Edit exam" });
    const name = within(dialog).getByRole("textbox", { name: "Exam" });
    await userEvent.clear(name);
    await userEvent.type(name, "Final");
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove the time" }));
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "What it covers (optional)" }),
      " Chapters 1 to 4 ",
    );
    held = [{ ...MIDTERM, title: "Final" }];
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Edit Final" })).toBeVisible();
    expect(sent("PUT", `/v1/exams/${MIDTERM.id}`)).toEqual([
      {
        title: "Final",
        course_id: CELLS.id,
        on_date: "2027-01-14",
        at_time: null,
        timezone: "Asia/Amman",
        covers: "Chapters 1 to 4",
      },
    ]);

    handlers.unshift((url) =>
      url.pathname === `/v1/exams/${MIDTERM.id}` ? new Response(null, { status: 204 }) : undefined,
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit Final" }));
    dialog = await screen.findByRole("dialog", { name: "Edit exam" });
    held = [];
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove exam" }));
    expect(
      await screen.findByText(/Add this course’s exam, and I’ll keep its date in mind/),
    ).toBeVisible();
    expect(sent("DELETE", `/v1/exams/${MIDTERM.id}`)).toHaveLength(1);
  });

  it("files an exam under another course, or under none", async () => {
    on("/v1/exams", () => json(200, [MIDTERM]));
    on(`/v1/exams/${MIDTERM.id}`, () => json(200, MIDTERM));
    serveCourse(CELLS);
    onMethod("GET", "/v1/course-activity", () =>
      json(200, [{ course: OPTICS, last_activity_at: "2026-12-19T09:00:00Z" }]),
    );
    setup(() => <CourseScreen courseId={CELLS.id} />);
    await userEvent.click(await screen.findByRole("button", { name: "Edit Midterm" }));
    let dialog = await screen.findByRole("dialog", { name: "Edit exam" });
    expect(within(dialog).getByRole("group", { name: "Course (optional)" })).toHaveTextContent(
      "Cell biology",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Change course" }));
    const picker = await screen.findByRole("dialog", { name: /^Choose a course for/ });
    await userEvent.click(await within(picker).findByRole("radio", { name: /Optics/ }));
    await userEvent.click(within(picker).getByRole("button", { name: "Move" }));
    dialog = await screen.findByRole("dialog", { name: "Edit exam" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(sent("PUT", `/v1/exams/${MIDTERM.id}`)).toEqual([
        expect.objectContaining({ course_id: OPTICS.id }),
      ]),
    );

    await userEvent.click(await screen.findByRole("button", { name: "Edit Midterm" }));
    dialog = await screen.findByRole("dialog", { name: "Edit exam" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove the course" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(sent("PUT", `/v1/exams/${MIDTERM.id}`).at(-1)).toEqual(
        expect.objectContaining({ course_id: null }),
      ),
    );
  });

  it("downloads an exam, and every one ahead, for the phone's calendar", async () => {
    const other = { ...MIDTERM, id: PAST.id, title: "Driving theory", course: null };
    on("/v1/courses/mine", () => json(200, []));
    on("/v1/exams", () => json(200, [MIDTERM, other]));
    on(
      "/v1/exams/calendar.ics",
      () => new Response("BEGIN:VCALENDAR", { headers: { "Content-Type": "text/calendar" } }),
    );
    const saved: string[] = [];
    URL.createObjectURL = vi.fn<() => string>(() => "blob:exams");
    URL.revokeObjectURL = vi.fn<() => void>();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    setup(CoursesScreen);
    await userEvent.click(
      await screen.findByRole("button", { name: "Add to calendar: Driving theory" }),
    );
    await waitFor(() => expect(saved).toEqual(["eulen-exams.ics"]));
    await userEvent.click(screen.getByRole("button", { name: "Add all to calendar" }));
    await waitFor(() => expect(saved).toHaveLength(2));
    expect(
      requested("/v1/exams/calendar.ics").map((url) => url.searchParams.get("exam_id")),
    ).toEqual([other.id, null]);
    click.mockRestore();
  });

  it("starts Max's preparation from the saved date", async () => {
    on("/v1/exams", () => json(200, [MIDTERM]));
    serveCourse(CELLS, true);
    setup(() => <CourseScreen courseId={CELLS.id} />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Prepare for an exam" })).toHaveAttribute(
        "href",
        `/tasks/new?course=${CELLS.id}&date=2027-01-14&time=09:00`,
      ),
    );
  });

  it("says it in Arabic", async () => {
    setDeviceLocale("ar");
    on("/v1/courses/mine", () => json(200, []));
    on("/v1/exams", () => json(200, [{ ...MIDTERM, days_left: 1 }]));
    setup(CoursesScreen, { ...ME, preferred_language: "ar" }, "ar");
    const part = await screen.findByRole("region", { name: "مواعيد الامتحانات" });
    expect(await within(part).findByRole("link", { name: "علم الخلية" })).toBeVisible();
    expect(within(part).getByText("غدًا")).toBeVisible();
    expect(within(part).getByRole("button", { name: "أضف إلى التقويم: Midterm" })).toBeVisible();
  });
});
