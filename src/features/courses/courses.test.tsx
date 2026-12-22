import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { ME_KEY, type Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ onSignOut: () => () => undefined }) }));
// The Library's row actions can start a chat from an item, through the drafts the app provides.
vi.mock("../drafts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../drafts")>()),
  useDraftActions: () => ({ update: vi.fn<() => void>() }),
}));

const { CoursesScreen } = await import("./CoursesScreen");
const { CourseScreen } = await import("./CourseScreen");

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

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  a = 1;
  m41 = 0;
  m42 = 0;
}

const fetchMock = vi.fn<typeof fetch>();
type Handler = (url: URL) => Response | undefined;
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

/** Requests made to `path`, with their queries. */
function requested(path: string): URL[] {
  return fetchMock.mock.calls.map(([input]) => urlOf(input)).filter((url) => url.pathname === path);
}

beforeEach(() => {
  handlers = [];
  fetchMock.mockImplementation((input) => {
    const url = urlOf(input);
    for (const handler of handlers) {
      const answer = handler(url);
      if (answer !== undefined) return Promise.resolve(answer);
    }
    // No exam saved, unless a test serves some.
    if (url.pathname === "/v1/exams") return Promise.resolve(json(200, []));
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
});

afterEach(() => {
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
      await screen.findByText("From the study plan of Biology at Northfield University."),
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
    expect(await screen.findByText("No course matches “zzz”.")).toBeInTheDocument();
    failing = true;
    await userEvent.type(field, "q");
    const alert = await screen.findByRole("alert", {}, { timeout: 5000 });
    expect(alert).toHaveTextContent("Couldn’t search the courses");
    failing = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No course matches “zzzq”.")).toBeInTheDocument();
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

  it("says exam preparation is part of Max on another plan, and offers it on Max", async () => {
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
    expect(await screen.findByText("Final exam: 50%")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Books" })).toBeNull();
    expect(screen.getByRole("link", { name: /The university’s page/ })).toHaveAttribute(
      "href",
      "https://northfield.test/bio101",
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
