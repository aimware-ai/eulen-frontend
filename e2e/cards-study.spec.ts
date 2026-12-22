import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { API_ORIGIN, signedIn } from "./session";

/**
 * Cards that say why and where from, glossaries, sets from chosen pages, going over misses and a
 * course's topics (29-flashcards.md, 46-courses.md §4.3), through the real app and router with
 * stand-ins for eulen-backend.
 */

const ME = "00000000-0000-4000-8000-000000000001";
const COURSE = "8c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e61";
const SET = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const TERMS = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a02";
const ITEM = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";
const AT = "2026-12-20T09:00:00Z";

const matrix = {
  reasoning_ceiling: "highest",
  reasoning_levels: ["none", "low", "high", "max"],
  queue_priority: "standard",
  deep_research: "full",
  council: true,
  agent_tasks: true,
  scheduled_tasks: true,
  study_groups: true,
  study_group_membership: true,
  weekly_recap: true,
  dashboard: "full",
  writer: "document",
  export: true,
  reference_manager_import: true,
  grounded_retrieval: true,
  card_sets: true,
  card_generation: true,
};

const pool = (name: string) => ({
  pool: name,
  remaining_5h: "40",
  remaining_5d: "300",
  capacity_5h: "50",
  capacity_5d: "400",
  fraction_remaining: "0.75",
  near: false,
});

const course = {
  id: COURSE,
  code: "BIO 201",
  name_en: "Cell biology",
  name_ar: "علم الخلية",
  withdrawn: false,
  university: {
    id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e60",
    name_en: "Northfield University",
    name_ar: "جامعة نورثفيلد",
  },
};

const set = (overrides: Record<string, unknown>) => ({
  created_by: "student",
  created_at: AT,
  card_count: 2,
  due_count: 0,
  new_count: 2,
  next_due_at: null,
  last_reviewed_at: null,
  course_id: COURSE,
  source: {
    kind: "library_item",
    id: ITEM,
    thread_id: null,
    first_page: 12,
    last_page: 20,
  },
  ...overrides,
});

const card = (n: number, prompt: string, answer: string, page: number) => ({
  id: `1b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a0${n}`,
  kind: "flashcard",
  prompt,
  answer,
  choices: null,
  explanation: "Water moves towards the side with more dissolved in it, until both sides are even.",
  evidence: {
    quote: "Net movement of water is from the dilute side to the concentrated side.",
    page,
    title: "Lecture 4",
    file: { kind: "library_item", id: ITEM },
  },
  due: false,
  schedule: { state: "new", due_at: null, last_reviewed_at: null, reps: 0, lapses: 0 },
});

const CARDS = [
  card(1, "What is osmosis?", "The movement of water across a membrane.", 14),
  card(2, "What drives osmosis?", "A difference in concentration.", 15),
];
const GLOSSARY = [
  card(3, "Turgor", "The pressure of water against a cell wall.", 18),
  card(4, "Osmosis", "The movement of water across a membrane.", 14),
];

const queued = (each: unknown) => ({
  card_set_id: SET,
  card_set_title: "Cell biology",
  card_set_kind: "flashcards",
  card: each,
});

interface Sent {
  method: string;
  path: string;
  body: unknown;
}

/** Signs in and answers the API; what each request sent is kept for the test to read. */
test.beforeEach(async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
});

async function open(page: Page, path: string, locale: "en" | "ar" = "en"): Promise<Sent[]> {
  const sent: Sent[] = [];
  const answers: Record<string, unknown> = {
    "GET /v1/me": {
      id: ME,
      email: "student@eulen.test",
      email_verified: true,
      role: "student",
      display_name: "Sara",
      picture: null,
      presence_mode: "automatic",
      picture_suspended: false,
      residence: null,
      university: { id: course.university.id, name: "Northfield University" },
      major: { id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f", name: "Biology" },
      country: "JO",
      academic_year: 2,
      profile_missing: [],
      preferred_language: locale,
      web_search_enabled: true,
      sounds_enabled: false,
      reduce_motion: true,
      auto_resume: true,
      reasoning_default: "low",
      council_reasoning_default: "low",
      timezone: "Asia/Amman",
      created_at: AT,
      institution_admin: false,
      university_unlisted: false,
    },
    "GET /v1/threads": { threads: [], next_cursor: null },
    "GET /v1/capabilities": {
      tier: "max",
      held_tier: "max",
      status: "active",
      dormant: false,
      capabilities: matrix,
      reasoning: { levels: ["none", "low", "high", "max"], default: "low" },
      limits: [],
      costs: [],
      tiers: { idle: matrix, plus: matrix, pro: matrix, max: matrix },
      plans: [],
      default_interval: "year",
      tier_limits: { idle: [], plus: [], pro: [], max: [] },
      deep_research_runs_per_5d: { idle: null, plus: 1, pro: 2, max: null },
      account: {
        interval: "year",
        current_period_end: null,
        ends_at_period_end: false,
        payer: "self",
        institution_name: null,
        has_billing_account: true,
      },
    },
    "GET /v1/usage": {
      general: pool("general"),
      web_search: pool("web_search"),
      overage_credits: "0",
      free_allowance: null,
      message_block: null,
    },
    "GET /v1/capabilities/attachments": {
      accepted: [{ mime: "application/pdf", extensions: [".pdf"], max_bytes: 25_000_000 }],
      max_per_message: 10,
    },
    "GET /v1/skills": { categories: [] },
    "GET /v1/study-groups": [],
    "GET /v1/exams": [],
    "GET /v1/tasks": [],
    "GET /v1/course-activity": [],
    "GET /v1/courses/mine": [{ course, year: 2, semester: 1, elective: false }],
    [`GET /v1/courses/${COURSE}`]: {
      ...course,
      credit_hours: 3,
      prerequisites: [],
      outline: {
        description_en: "How cells are built and work.",
        description_ar: null,
        topics: ["Membranes and transport", "Mitosis"],
        outcomes: [],
        textbooks: [],
        assessment: [],
        source_url: null,
      },
    },
    [`GET /v1/courses/${COURSE}/reading-position`]: { position: null },
    "GET /v1/library/items": [],
    [`GET /v1/library/items/${ITEM}`]: {
      id: ITEM,
      kind: "upload",
      title: "Lecture 4",
      ingest_status: "ready",
      page_count: 30,
      created_at: AT,
      updated_at: AT,
    },
    "GET /v1/card-sets": [
      set({ id: SET, title: "Cell biology", kind: "flashcards" }),
      set({ id: TERMS, title: "Key terms in transport", kind: "terms" }),
    ],
    [`GET /v1/card-sets/${SET}`]: set({ id: SET, title: "Cell biology", kind: "flashcards" }),
    [`GET /v1/card-sets/${SET}/cards`]: CARDS,
    [`GET /v1/card-sets/${SET}/attempts`]: [],
    [`GET /v1/card-sets/${TERMS}`]: set({
      id: TERMS,
      title: "Key terms in transport",
      kind: "terms",
    }),
    [`GET /v1/card-sets/${TERMS}/cards`]: GLOSSARY,
    [`GET /v1/card-sets/${TERMS}/attempts`]: [],
    "GET /v1/card-reviews/due": { cards: [], total_due: 0, total_new: 2 },
    "GET /v1/card-reviews/missed": { cards: [queued(CARDS[0]), queued(CARDS[1])], total: 2 },
    "POST /v1/card-sets/generate": set({ id: SET, title: "Cell biology", kind: "quiz" }),
  };
  await signedIn(page);
  await page.route(`${API_ORIGIN}/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const data = request.postData();
    sent.push({
      method: request.method(),
      path: url.pathname,
      body: data === null ? null : JSON.parse(data),
    });
    const body = answers[`${request.method()} ${url.pathname}`];
    await route.fulfill(
      body === undefined
        ? { status: 404, json: { error: { code: "not_found", message: null } } }
        : { status: request.method() === "POST" ? 201 : 200, json: body },
    );
  });
  await page.goto(path);
  // The first page of a run also loads the app: wait for it, not for what the test is about.
  await expect(page.getByRole("heading").nth(1)).toBeVisible({ timeout: 20_000 });
  return sent;
}

test("goes over the misses: why comes with the answer, and the last card can be looked at again", async ({
  page,
}) => {
  await open(page, "/cards");
  await expect(page.getByText("2 cards you last got wrong")).toBeVisible();
  await page.getByRole("link", { name: "Go over them" }).click();
  const study = page.getByRole("dialog").filter({ has: page.locator(".eulen-study-body") });
  await expect(study.getByText("What is osmosis?")).toBeVisible();
  await expect(study.getByText("Net movement of water")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(study.getByText("Net movement of water")).toBeVisible();
  await expect(study.getByRole("link", { name: /See page 14/ })).toHaveAttribute(
    "target",
    "_blank",
  );
  expect(await wcagViolations(page)).toEqual([]);
  await page.keyboard.press("Digit1");
  await expect(study.getByText("What drives osmosis?")).toBeVisible();
  await study.getByRole("button", { name: "Look back at the last card" }).click();
  await expect(study.getByText("What is osmosis?")).toBeVisible();
  await expect(study.getByRole("button", { name: /Got it/ })).toHaveCount(0);
  await study.getByRole("button", { name: "Back to where you were" }).click();
  await expect(study.getByRole("button", { name: /Show answer/ })).toBeVisible();
});

test("asks Eulen about a card in a draft, never sending it", async ({ page }) => {
  const sent = await open(page, `/cards/${SET}`);
  await expect(page.getByText(/Pages 12–20/)).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("button", { name: "More for card 1" }).click();
  await page.getByRole("menuitem", { name: "Ask Eulen about this" }).click();
  await expect(page.getByRole("textbox", { name: /Message/ }).first()).toHaveValue(
    /What is osmosis\?/,
  );
  expect(sent.filter((each) => each.method === "POST" && each.path.includes("threads"))).toEqual(
    [],
  );
});

test("reads key terms as a searched glossary, in both languages", async ({ page }) => {
  await open(page, `/cards/${TERMS}`);
  await expect(page.locator(".eulen-cards-term")).toHaveText(["Osmosis", "Turgor"]);
  await page.getByRole("searchbox", { name: "Find a term" }).fill("pressure");
  await expect(page.locator(".eulen-cards-term")).toHaveText(["Turgor"]);
  expect(await wcagViolations(page)).toEqual([]);
});

test("makes a quiz from the pages a section's link named", async ({ page }) => {
  const sent = await open(
    page,
    `/cards/new?from=library_item&id=${ITEM}&kind=quiz&page_from=3&page_to=9&title=Transport`,
  );
  await expect(page.getByRole("radio", { name: /Only some pages/ })).toBeChecked();
  await expect(page.getByRole("spinbutton", { name: "First page" })).toHaveValue("3");
  await expect(page.getByRole("textbox", { name: /Title/ })).toHaveValue("Transport");
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("button", { name: "Make set" }).click();
  await expect
    .poll(() => sent.find((each) => each.path === "/v1/card-sets/generate")?.body)
    .toEqual({
      source: "library_item",
      source_id: ITEM,
      kind: "quiz",
      count: 10,
      title: "Transport",
      page_from: 3,
      page_to: 9,
    });
});

test("starts a question from a course's topic, about that course", async ({ page }) => {
  await open(page, `/courses/${COURSE}`);
  await page.getByRole("button", { name: "Topics" }).click();
  await page.getByRole("button", { name: "Mitosis" }).click();
  await expect(page.getByRole("menuitem", { name: "Quiz me" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("menuitem", { name: "Quiz me" }).click();
  await expect(page.getByRole("textbox", { name: /Message/ }).first()).toHaveValue(
    "Quiz me on “Mitosis”, one question at a time.",
  );
});

test("holds in Arabic, on a phone, with nothing past the edge", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of [`/cards/${TERMS}`, `/cards/${SET}`, `/courses/${COURSE}`, "/cards"]) {
    await open(page, path, "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    expect(await wcagViolations(page)).toEqual([]);
  }
});
