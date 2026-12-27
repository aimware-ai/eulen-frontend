import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { API_ORIGIN, signedIn } from "./session";

/**
 * Work kept in Writer and the Library, through the real app and router with stand-ins for eulen-backend:
 * finding a document (32-writer.md §4.1), feedback beside the text it is about (§4.8), what a document
 * holds besides text (§4.9, §4.10), a recording played from its transcript (26-library.md §4.3), and one
 * search over everything (20-chat.md §15), in both languages.
 */

const ME = "00000000-0000-4000-8000-000000000001";
const id = (n: number) => `7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c${String(n)}`;
const [ESSAY, SHEET, LECTURE, SET, COURSE, RUBRIC] = [50, 51, 52, 54, 55, 56].map(id);
const AT = "2026-12-20T09:00:00Z";
const STORAGE = "http://127.0.0.1:7070";

const course = {
  id: COURSE,
  code: "BIO 201",
  name_en: "Cell biology",
  name_ar: "علم الخلية",
  university: { id: id(60), name_en: "Northfield University", name_ar: "جامعة نورثفيلد" },
};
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
  writer: "structured",
  writer_drafting: true,
  export: true,
  reference_manager_import: true,
  grounded_retrieval: true,
  card_sets: true,
  card_generation: true,
};
const QUOTE = "Water moves toward the side with more solute.";
const essay = {
  id: ESSAY,
  kind: "doc",
  title: "Essay on osmosis",
  course_id: COURSE,
  version: 4,
  updated_at: AT,
  content: {
    blocks: [
      { type: "heading", level: 1, text: "Osmosis" },
      { type: "paragraph", runs: [{ text: `${QUOTE} This is why cells swell in fresh water.` }] },
      {
        type: "table",
        header: true,
        rows: [
          [[{ text: "Solution" }], [{ text: "The cell" }]],
          [[{ text: "Hypotonic" }], [{ text: "swells" }]],
        ],
      },
      { type: "math", tex: "\\Pi = iMRT" },
      { type: "code", language: "python", text: "print(i * M * R * T)" },
    ],
  },
};
const feedback = {
  id: id(70),
  document_id: ESSAY,
  version: 4,
  instructions: "Explain osmosis with an example.",
  rubric_item_id: RUBRIC,
  rubric_title: "Essay rubric",
  compared_with_id: id(71),
  summary: "The idea is clear and in the right order. The example needs one more step.",
  criteria: [
    {
      name: "Accuracy",
      level: "good",
      earlier_level: "developing",
      reason: "The direction of movement is right.",
      points: [
        { comment: "This states the idea well.", quote: QUOTE },
        { comment: "Say what stops the movement.", quote: null },
      ],
      next_step: "Add a sentence on when the movement stops.",
      progress: "You corrected the direction.",
    },
  ],
  created_at: AT,
};
const recording = {
  id: LECTURE,
  kind: "upload",
  title: "Lecture 4, osmosis",
  tags: [],
  ingest_status: "ready",
  mime: "audio/wav",
  bytes: 16_044,
  created_at: AT,
  course_ids: [COURSE],
  url: `${STORAGE}/lecture.wav`,
};
const passages = [
  { starts_at_seconds: 0, text: "Welcome back. Today is about water." },
  { starts_at_seconds: 1, text: "ينتقل الماء إلى الجانب الأكثر تركيزًا." },
  { starts_at_seconds: 2, text: "It stops when the pressure balances." },
];

/** Four seconds of silence, as a file a browser plays. */
function silence(): Buffer {
  const rate = 8_000;
  const samples = rate * 4;
  const wav = Buffer.alloc(44 + samples, 128);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples, 40);
  return wav;
}

async function open(
  page: Page,
  browserName: string,
  path: string,
  locale: "en" | "ar" = "en",
  /** Answers of the test's own; a promise answers once it resolves. */
  more: Record<string, unknown> = {},
) {
  await guardFirefoxAriaReflection(page, browserName);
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
      university: { id: course.university.id, name: course.university.name_en },
      major: { id: id(61), name: "Biology" },
      country: "JO",
      academic_year: 2,
      profile_missing: [],
      preferred_language: locale,
      web_search_enabled: true,
      sounds_enabled: true,
      reduce_motion: false,
      auto_resume: true,
      reasoning_default: "low",
      council_reasoning_default: "low",
      timezone: "Asia/Amman",
      created_at: AT,
      institution_admin: false,
      university_unlisted: false,
    },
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
    },
    "GET /v1/capabilities/attachments": {
      accepted: [{ mime: "application/pdf", extensions: [".pdf"], max_bytes: 25_000_000 }],
      max_per_message: 10,
    },
    "GET /v1/threads": { threads: [], next_cursor: null },
    "GET /v1/threads/search": {
      results: [
        {
          thread: {
            id: id(80),
            title: "Why does osmosis stop?",
            creator_user_id: ME,
            study_group_id: null,
            archived_at: null,
            created_at: AT,
            last_activity_at: AT,
          },
          title_highlights: [{ start: 9, end: 16 }],
          message: null,
        },
      ],
      next_cursor: null,
    },
    "GET /v1/study-groups": [],
    "GET /v1/course-activity": [],
    "GET /v1/courses/mine": [{ course, year: 2, semester: 1, elective: false }],
    [`GET /v1/courses/${COURSE}`]: { ...course, prerequisites: [], outline: null },
    "GET /v1/documents": [
      { id: ESSAY, kind: "doc", title: essay.title, updated_at: AT, course_id: COURSE },
      { id: SHEET, kind: "sheet", title: "ميزانية المختبر", updated_at: AT, course_id: null },
    ],
    [`GET /v1/documents/${ESSAY}`]: essay,
    [`GET /v1/documents/${ESSAY}/feedback`]: [feedback],
    [`GET /v1/documents/${ESSAY}/proposals`]: [],
    "GET /v1/library/items": [recording],
    "GET /v1/library/tags": [],
    [`GET /v1/library/items/${LECTURE}`]: recording,
    [`GET /v1/library/items/${LECTURE}/transcript`]: { passages },
    "GET /v1/card-sets": [
      {
        id: SET,
        title: "Osmosis",
        kind: "flashcards",
        created_by: "student",
        created_at: AT,
        card_count: 12,
        due_count: 3,
        new_count: 0,
      },
    ],
  };
  await signedIn(page);
  // Object storage answers a part of a file, which is what lets a player go to a place in it.
  await page.route(`${STORAGE}/**`, (route) => {
    const file = silence();
    const range = /^bytes=(\d+)-(\d*)$/u.exec(route.request().headers()["range"] ?? "");
    if (range === null) return route.fulfill({ contentType: "audio/wav", body: file });
    const from = Number(range[1]);
    const to = range[2] === "" ? file.length - 1 : Number(range[2]);
    return route.fulfill({
      status: 206,
      contentType: "audio/wav",
      headers: {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${String(from)}-${String(to)}/${String(file.length)}`,
      },
      body: file.subarray(from, to + 1),
    });
  });
  await page.route(`${API_ORIGIN}/v1/**`, async (route) => {
    const request = route.request();
    const name = `${request.method()} ${new URL(request.url()).pathname}`;
    const body = await (more[name] ?? answers[name]);
    await route.fulfill(
      body === undefined
        ? { status: 404, json: { error: { code: "not_found", message: null } } }
        : { json: body },
    );
  });
  await page.goto(path);
  await expect(page.getByText("Opening Eulen")).toBeHidden({ timeout: 20_000 });
  await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
}

/** Nothing wider than the window: the page never scrolls sideways. */
async function fits(page: Page): Promise<void> {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

for (const locale of ["en", "ar"] as const) {
  const ar = locale === "ar";
  test.describe(`in ${locale}`, () => {
    test("lists documents to search and narrow to a course", async ({ page, browserName }) => {
      await open(page, browserName, "/writer", locale);
      const list = page.getByRole("list", { name: ar ? "مستنداتك" : "Your documents" });
      await expect(list.getByRole("listitem")).toHaveCount(2);
      await expect(page.getByRole("searchbox")).toBeVisible();
      await fits(page);
      expect(await wcagViolations(page)).toEqual([]);
    });

    test("opens what was deleted though the row fills while it is pressed", async ({
      page,
      browserName,
    }) => {
      // The course filter and the search arrive with their answers, before this button in the row: it slid
      // from under the press, and nothing opened (CI 2026-12-27, Firefox).
      const { promise: courses, resolve: arrive } = Promise.withResolvers<unknown>();
      const { promise: documents, resolve: list } = Promise.withResolvers<unknown>();
      await open(page, browserName, "/writer", locale, {
        "GET /v1/courses/mine": courses,
        "GET /v1/documents": documents,
        "GET /v1/documents/removed": [],
      });
      await page.getByRole("button", { name: ar ? "المحذوفة مؤخرًا" : "Recently deleted" }).hover();
      await page.mouse.down();
      arrive([{ course, year: 2, semester: 1, elective: false }]);
      list([{ id: ESSAY, kind: "doc", title: essay.title, updated_at: AT, course_id: COURSE }]);
      await expect(page.getByRole("combobox")).toBeVisible();
      await expect(page.getByRole("searchbox")).toBeVisible();
      await page.mouse.up();
      await expect(page.getByRole("dialog")).toBeVisible();
    });

    test("shows feedback beside the words it quotes, and changes none", async ({
      page,
      browserName,
    }) => {
      await open(page, browserName, `/writer/${ESSAY}`, locale);
      const text = page.getByText(QUOTE);
      await expect(text).toBeVisible({ timeout: 20_000 });
      await expect(page.locator(".katex").first()).toBeVisible();
      await page
        .getByRole("button", { name: ar ? "الملاحظات" : "Feedback", exact: true })
        .first()
        .click();
      await expect(page.getByText(feedback.criteria[0]!.reason)).toBeVisible();
      await page
        .getByRole("button", { name: ar ? /اعرضه في المستند/u : /Show in document/u })
        .first()
        .click();
      await expect
        .poll(() => page.evaluate(() => window.getSelection()?.toString()))
        .toContain(QUOTE.slice(0, -1));
      await fits(page);
      expect(await wcagViolations(page)).toEqual([]);
    });

    test("plays a recording from what is said in it", async ({ page, browserName }) => {
      await open(page, browserName, `/library/${LECTURE}?t=1`, locale);
      const said = page.getByRole("listitem").filter({ hasText: passages[1]!.text });
      await expect(said).toHaveAttribute("aria-current", "true");
      await page.getByRole("button", { name: ar ? "شغّل من ٠:٠٢" : "Play from 0:02" }).click();
      await expect(
        page.getByRole("listitem").filter({ hasText: passages[2]!.text }),
      ).toHaveAttribute("aria-current", "true");
      await fits(page);
      expect(await wcagViolations(page)).toEqual([]);
    });

    test("finds every kind of work from one field", async ({ page, browserName }) => {
      await open(page, browserName, "/search?q=osmosis", locale);
      for (const kind of ar
        ? ["المكتبة", "المستندات", "البطاقات والاختبارات", "المحادثات"]
        : ["Library", "Documents", "Flashcards and quizzes", "Conversations"]) {
        await expect(
          page.getByRole("main").getByRole("heading", { level: 2, name: kind, exact: true }),
        ).toBeVisible();
      }
      await expect(page.getByRole("link", { name: /Why does osmosis stop/u })).toBeVisible();
      await fits(page);
      expect(await wcagViolations(page)).toEqual([]);
    });

    test("narrows the Library to a course and to recordings", async ({ page, browserName }) => {
      await open(page, browserName, `/library?course=${COURSE!}&kind=recordings`, locale);
      await expect(page.getByRole("link", { name: /Lecture 4, osmosis/u }).first()).toBeVisible();
      await expect(
        page.getByRole("button", { name: ar ? "التسجيلات" : "Recordings", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await fits(page);
      expect(await wcagViolations(page)).toEqual([]);
    });
  });
}

test("a phone holds the feedback and the recording without scrolling sideways", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, browserName, `/library/${LECTURE}`);
  await expect(page.getByRole("button", { name: "Play from 0:02" })).toBeVisible();
  await fits(page);
  await open(page, browserName, `/writer/${ESSAY}`);
  await expect(page.getByText(QUOTE)).toBeVisible({ timeout: 20_000 });
  // The bar keeps the title and what the student does with it; Feedback is in its menu.
  await expect(page.getByRole("heading", { level: 1, name: essay.title })).toBeVisible();
  await page.getByRole("button", { name: /^More for .*Essay/u }).click();
  await page.getByRole("menuitem", { name: "Feedback" }).click();
  await expect(page.getByText(feedback.criteria[0]!.reason)).toBeVisible();
  await fits(page);
});
