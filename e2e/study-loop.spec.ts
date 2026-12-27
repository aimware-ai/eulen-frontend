import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { API_ORIGIN, signedIn } from "./session";

/**
 * Chat as a place to study a course, through the real app and router with stand-ins for eulen-backend:
 * a limit said before anything is written (20-chat.md §5.6), a chosen course carried into every way of
 * sending (46-courses.md §4.4) with its own ways to start (CR10), Writer documents as sources (§18.1)
 * an answer kept in Writer (32-writer.md §4.7), what a conversation missed kept as flashcards
 * (29-flashcards.md §4.10), and a reference looked up, corrected and cited (26-library.md §4.3, §4.4).
 */

const ME = "00000000-0000-4000-8000-000000000001";
const COURSE = "8c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e61";
const THREAD = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const ANSWER = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4e";
const QUESTION = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4f";
const DOCUMENT = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c50";
const AT = "2026-12-20T09:00:00Z";

const university = {
  id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e60",
  name_en: "Northfield University",
  name_ar: "جامعة نورثفيلد",
};
const course = {
  id: COURSE,
  code: "BIO 201",
  name_en: "Cell biology",
  name_ar: "علم الخلية",
  university,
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

const thread = (overrides: Record<string, unknown> = {}) => ({
  id: THREAD,
  title: "Osmosis",
  creator_user_id: ME,
  study_group_id: null,
  archived_at: null,
  created_at: AT,
  last_activity_at: AT,
  course_id: null,
  ...overrides,
});

const message = (overrides: Record<string, unknown>) => ({
  parent_message_id: null,
  author_user_id: ME,
  reasoning_content: null,
  branch_position: 1,
  branch_total: 1,
  created_at: AT,
  ...overrides,
});

const detail = {
  thread: thread(),
  messages: [
    message({ id: QUESTION, role: "user", content: "What moves water?" }),
    message({
      id: ANSWER,
      parent_message_id: QUESTION,
      role: "assistant",
      content: "Osmosis moves water across a membrane.",
    }),
  ],
  turns: { running: null, queue: [] },
};

interface Sent {
  method: string;
  path: string;
  body: unknown;
}

interface Setup {
  block?: Record<string, unknown> | null;
  threads?: unknown[];
  locale?: "en" | "ar";
  /** Answers of the test's own, over the ones every test has; a promise answers once it resolves. */
  more?: Record<string, unknown>;
}

/** Signs in and answers the API; what each request sent is kept for the test to read. */
async function open(
  page: Page,
  path: string,
  { block = null, threads = [thread()], locale = "en", more = {} }: Setup = {},
) {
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
      university: { id: university.id, name: "Northfield University" },
      major: { id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f", name: "Biology" },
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
    "GET /v1/threads": { threads, next_cursor: null },
    [`GET /v1/threads/${THREAD}`]: detail,
    "POST /v1/threads": thread({ course_id: COURSE }),
    [`PATCH /v1/threads/${THREAD}`]: thread({ course_id: COURSE }),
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
      message_block: block,
    },
    "GET /v1/capabilities/attachments": {
      accepted: [{ mime: "application/pdf", extensions: [".pdf"], max_bytes: 25_000_000 }],
      max_per_message: 10,
    },
    "GET /v1/skills": {
      categories: [
        {
          id: "citation_style",
          name: "Citation style",
          chat_only: false,
          skills: [{ id: "apa", name: "APA 7", description: "Author and date." }],
        },
        {
          id: "study_method",
          name: "Study method",
          chat_only: true,
          skills: [{ id: "teach-back", name: "Teach-back", description: "You explain." }],
        },
      ],
    },
    "POST /v1/skills/match": { skills: [] },
    "GET /v1/study-groups": [],
    "GET /v1/courses/mine": [{ course, year: 2, semester: 1, elective: false }],
    [`GET /v1/courses/${COURSE}`]: { ...course, prerequisites: [], outline: null },
    "GET /v1/library/items": [],
    "GET /v1/documents": [{ id: DOCUMENT, kind: "doc", title: "Essay on osmosis", updated_at: AT }],
    "POST /v1/documents/from-message": {
      id: DOCUMENT,
      kind: "doc",
      title: "Osmosis",
      content: { blocks: [] },
      version: 1,
      updated_at: AT,
    },
    [`POST /v1/threads/${THREAD}/council`]: {
      id: "6d1f0000-0000-4000-8000-0000000000c1",
      thread_id: THREAD,
      user_id: ME,
      status: "queued",
      question: "Q",
      message_id: null,
      cancel_requested: false,
    },
    ...more,
  };
  await signedIn(page);
  await page.route(`${API_ORIGIN}/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const key = `${request.method()} ${url.pathname}`;
    const data = request.postData();
    sent.push({
      method: request.method(),
      path: url.pathname,
      body: data === null ? null : JSON.parse(data),
    });
    const body = await answers[key];
    await route.fulfill(
      body === undefined
        ? { status: 404, json: { error: { code: "not_found", message: null } } }
        : { status: request.method() === "POST" ? 201 : 200, json: body },
    );
  });
  await page.goto(path);
  // The first page of a run also loads the app: wait for it, not for what the test is about.
  await expect(page.getByText("Opening Eulen")).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole("textbox").first()).toBeVisible({ timeout: 20_000 });
  return sent;
}

const field = (page: Page) => page.getByRole("textbox", { name: /Message|رسالة/ }).first();
const bodyOf = (sent: Sent[], method: string, path: string) =>
  sent.find((each) => each.method === method && each.path === path)?.body;

test("says a limit before anything is written, and keeps the words", async ({ page }) => {
  const reset = new Date(Date.now() + 2 * 3_600_000).toISOString();
  await open(page, "/", {
    block: {
      code: "window_exhausted",
      message: "Refused.",
      reset_at: reset,
      overage_available: true,
      waits: false,
    },
  });
  await expect(page.locator(".eulen-composer-reason")).toContainText(
    "You’re out of messages for now.",
  );
  await expect(page.getByRole("button", { name: "Add credits" })).toBeVisible();
  await field(page).fill("What moves water?");
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(field(page)).toHaveValue("What moves water?");
  expect(await wcagViolations(page)).toEqual([]);
});

/** Holds one request until the test lets it go, answering with `response`. */
async function hold(page: Page, path: string, response: { status: number; json: unknown }) {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(`${API_ORIGIN}${path}`, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await released;
    return route.fulfill(response);
  });
  return release;
}

test("keeps what is typed while a new chat's first message is on its way", async ({ page }) => {
  const sent = await open(page, "/");
  const create = await hold(page, "/v1/threads", { status: 201, json: thread() });
  await hold(page, `/v1/threads/${THREAD}/messages`, { status: 503, json: {} });
  const accepted = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().endsWith(`/${THREAD}/messages`),
  );
  await field(page).fill("What moves water?");
  await field(page).press("Enter");
  await field(page).press("End");
  await field(page).pressSequentially(" And salt?");
  create();
  // The student doesn't stop typing for the thread to be made and its address to be taken.
  await field(page).pressSequentially(" And sugar, in a plant's cells?", { delay: 15 });
  await expect(page).toHaveURL(new RegExp(`/chat/${THREAD}$`));
  expect((await accepted).postDataJSON()).toMatchObject({ content: "What moves water?" });
  await expect(field(page)).toHaveValue("And salt? And sugar, in a plant's cells?");
  expect(sent.filter((each) => each.method === "POST" && each.path === "/v1/threads")).toEqual([]);
});

test("a refused message comes back before what was typed after it", async ({ page }) => {
  await open(page, `/chat/${THREAD}`);
  const refuse = await hold(page, `/v1/threads/${THREAD}/messages`, {
    status: 409,
    json: { error: { code: "queue_full", message: "Too many messages are waiting." } },
  });
  await field(page).fill("What moves water?");
  await field(page).press("Enter");
  await expect(field(page)).toHaveValue("");
  await field(page).pressSequentially("And salt?");
  refuse();
  await expect(field(page)).toHaveValue("What moves water?\n\nAnd salt?");
});

test("keeps what is typed while Council is being asked", async ({ page }) => {
  await open(page, `/chat/${THREAD}`);
  const start = await hold(page, `/v1/threads/${THREAD}/council`, {
    status: 201,
    json: {
      id: "6d1f0000-0000-4000-8000-0000000000c1",
      thread_id: THREAD,
      user_id: ME,
      status: "queued",
      question: "What moves water?",
      message_id: null,
      cancel_requested: false,
    },
  });
  await field(page).fill("What moves water?");
  await page.getByRole("button", { name: "Council", exact: true }).click();
  await page.getByRole("button", { name: "Ask Council" }).click();
  await field(page).press("End");
  await field(page).pressSequentially(" And salt?");
  start();
  await expect(field(page)).toHaveValue("And salt?");
});

test("says when a message that waits for its reset is answered, and lets it be sent", async ({
  page,
}) => {
  const reset = new Date(Date.now() + 2 * 3_600_000).toISOString();
  await open(page, "/", {
    block: { code: "window_exhausted", message: "Refused.", reset_at: reset, waits: true },
  });
  await expect(page.locator(".eulen-composer-reason")).toContainText("Eulen answers it at");
  await field(page).fill("What moves water?");
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
});

test("offers a returning student a course's ways to start, and carries the course to Council", async ({
  page,
}) => {
  const sent = await open(page, `/?course=${COURSE}`);
  await page.getByRole("button", { name: "Quiz me" }).click();
  await expect(field(page)).toHaveValue(/^Quiz me on this course/);
  await expect(page.getByRole("button", { name: "Explain it to Eulen" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);

  await page.getByRole("button", { name: "Council", exact: true }).click();
  // The course goes with it, so nothing is said to stay behind.
  await expect(page.getByText(/doesn’t read attached files/)).toHaveCount(0);
  await page.getByRole("button", { name: "Ask Council" }).click();
  await expect.poll(() => bodyOf(sent, "POST", `/v1/threads/${THREAD}/council`)).toBeTruthy();
  expect(bodyOf(sent, "POST", "/v1/threads")).toEqual({ course_id: COURSE });
});

test("holds the composer still under a press while the ways to start arrive", async ({ page }) => {
  // A student who presses Attach files as the page still opens gets the picker (CI 2026-12-27, Firefox:
  // the button glided away between the press and its release, and nothing opened).
  const { promise: threads, resolve: arrive } = Promise.withResolvers<unknown>();
  await open(page, "/", { more: { "GET /v1/threads": threads } });
  const attach = page.getByRole("button", { name: "Attach files" });
  await expect(attach).toBeEnabled();
  const before = await attach.boundingBox();
  if (before === null) throw new Error("Attach files is not drawn");
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  arrive({ threads: [], next_cursor: null });
  await expect(page.locator(".eulen-starters")).toBeAttached();
  // Longer than the glide the arrival would have started (320 ms).
  await page.waitForTimeout(400);
  expect((await attach.boundingBox())?.y).toBeCloseTo(before.y, 0);

  const chooser = page.waitForEvent("filechooser", { timeout: 5_000 });
  await page.mouse.up();
  await chooser;
  // Let go, the composer makes room for them.
  await expect.poll(async () => (await attach.boundingBox())?.y).toBeGreaterThan(before.y + 20);
});

test("a press holds a glide under way, which goes on when it is let go", async ({ page }) => {
  const { promise: threads, resolve: arrive } = Promise.withResolvers<unknown>();
  await open(page, "/", { more: { "GET /v1/threads": threads } });
  await expect(page.getByRole("button", { name: "Attach files" })).toBeEnabled();
  // Pressed from inside the page, on the frame the glide is first seen, so the test never races it.
  const held = page.evaluate(async () => {
    const dock = document.querySelector<HTMLElement>(".eulen-chat > .eulen-workspace-dock");
    if (dock === null) throw new Error("no composer");
    const frame = () => new Promise(requestAnimationFrame);
    while (dock.style.transform === "") await frame();
    dock.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    await frame();
    const top = dock.getBoundingClientRect().top;
    await new Promise((done) => setTimeout(done, 400));
    const later = dock.getBoundingClientRect().top;
    const gliding = dock.style.transform !== "";
    dock.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    return { moved: Math.abs(later - top), gliding };
  });
  arrive({ threads: [], next_cursor: null });
  const { moved, gliding } = await held;
  expect(gliding).toBe(true);
  expect(moved).toBeLessThan(0.5);
  await expect
    .poll(() =>
      page
        .locator(".eulen-chat > .eulen-workspace-dock")
        .evaluate((dock) => getComputedStyle(dock).transform),
    )
    .toBe("none");
});

test("offers Teach-back for a message and not for Deep research", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Skills" }).click();
  await expect(page.getByRole("menuitemradio", { name: /Teach-back/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Deep research" }).click();
  await page.getByRole("button", { name: "Skills" }).click();
  await expect(page.getByRole("menuitemradio", { name: /APA 7/ })).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: /Teach-back/ })).toHaveCount(0);
});

test("narrows a message to a Writer document, from the panel and by typing @", async ({ page }) => {
  const sent = await open(page, `/chat/${THREAD}`);
  await page.getByRole("button", { name: "Sources" }).click();
  await page.getByRole("tab", { name: "Writer" }).click();
  await page.getByRole("checkbox", { name: "Essay on osmosis" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await field(page).fill("Is my argument sound? @essay");
  await page.getByRole("option", { name: /Essay on osmosis/ }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect
    .poll(() => bodyOf(sent, "POST", `/v1/threads/${THREAD}/messages`))
    .toMatchObject({ scope: { kind: "document", ids: [DOCUMENT] } });
});

test("keeps an answer in Writer and opens it from the toast", async ({ page }) => {
  const sent = await open(page, `/chat/${THREAD}`);
  await page.getByRole("button", { name: "Save to Writer" }).click();
  await expect(page.getByText(/Saved “.*Osmosis.*” to Writer/).first()).toBeVisible();
  expect(bodyOf(sent, "POST", "/v1/documents/from-message")).toEqual({ message_id: ANSWER });
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/writer/${DOCUMENT}`));
});

/** A part of a written citation. */
const spans = (text: string, italic = false) => ({ text, italic });

const REVIEW = `/v1/threads/${THREAD}/missed/review`;
const studied = {
  [`GET /v1/threads/${THREAD}`]: {
    ...detail,
    thread: thread({ course_id: COURSE }),
    messages: [
      ...detail.messages,
      message({
        id: "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c60",
        parent_message_id: ANSWER,
        role: "user",
        content: "So water moves toward less salt.",
      }),
      message({
        id: "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c61",
        parent_message_id: "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c60",
        role: "assistant",
        content: "Not quite: it moves toward more salt.",
      }),
    ],
  },
  [`POST ${REVIEW}`]: {
    missed: [
      {
        kind: "question",
        prompt: "Which way does water move in osmosis?",
        answer: "Toward the side with more salt.",
        said: "So water moves toward less salt.",
        card_id: null,
        times_missed: 0,
      },
      {
        kind: "concept",
        prompt: "What is a semipermeable membrane?",
        answer: "One that lets water through and holds back salt.",
        said: "A wall with holes",
        card_id: DOCUMENT,
        times_missed: 2,
      },
    ],
    reviewed_through: "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c61",
    complete: true,
  },
  [`POST /v1/threads/${THREAD}/missed`]: { card_set: null },
};

for (const locale of ["en", "ar"] as const) {
  test(`keeps what a conversation missed as flashcards (${locale})`, async ({
    page,
    browserName,
  }) => {
    // Firefox crashes the page when axe reads an element-reflection property (`axe.ts`).
    await guardFirefoxAriaReflection(page, browserName);
    const words =
      locale === "en"
        ? { open: "Save what I missed", find: "Find them", save: "Save 1" }
        : { open: "احفظ ما أخطأت فيه", find: "ابحث عنها", save: "حفظ ١" };
    const sent = await open(page, `/chat/${THREAD}`, { locale, more: studied });
    await page.getByRole("button", { name: words.open }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: words.find })).toBeVisible();
    expect(bodyOf(sent, "POST", REVIEW)).toBeUndefined();
    await dialog.getByRole("button", { name: words.find }).click();
    await dialog.getByRole("checkbox", { name: /semipermeable/ }).click();
    expect(await wcagViolations(page)).toEqual([]);
    await dialog.getByRole("button", { name: words.save }).click();
    // The toast that follows is a dialog too: what goes is the one with the list.
    await expect(dialog.getByRole("checkbox")).toHaveCount(0);
    expect(bodyOf(sent, "POST", `/v1/threads/${THREAD}/missed`)).toMatchObject({
      missed: [{ prompt: "Which way does water move in osmosis?" }],
    });
  });

  test(`looks a reference up, adds it corrected, and cites it (${locale})`, async ({
    page,
    browserName,
  }) => {
    // Firefox crashes the page when axe reads an element-reflection property (`axe.ts`).
    await guardFirefoxAriaReflection(page, browserName);
    const words =
      locale === "en"
        ? {
            field: "DOI or web address",
            find: "Find it",
            volume: "Volume",
            add: "Add to Library",
            cite: "Copy citation",
          }
        : {
            field: "معرّف DOI أو عنوان الصفحة",
            find: "ابحث عنه",
            volume: "المجلد",
            add: "إضافة إلى المكتبة",
            cite: "نسخ الاستشهاد",
          };
    const fields = {
      title: "How leaves drink",
      kind: "article",
      authors: [{ given: "Lina", family: "Haddad", literal: "" }],
      editors: [],
      published_on: "2024-03",
      venue: "Leaves",
      volume: "4",
      doi: "10.1000/leaves",
    };
    const item = {
      id: DOCUMENT,
      kind: "reference_import",
      title: fields.title,
      reference: {
        authors: ["Haddad, Lina"],
        year: 2024,
        venue: "Leaves",
        doi: fields.doi,
        url: null,
        fields,
      },
    };
    const sent = await open(page, "/library/import", {
      locale,
      more: {
        "GET /v1/reference-managers": [],
        "POST /v1/references/lookup": { reference: fields, failure: null },
        "POST /v1/library/items/reference": item,
        [`GET /v1/library/items/${DOCUMENT}`]: item,
        "POST /v1/references/citations": {
          citations: [
            {
              item_id: DOCUMENT,
              entry: [spans("Haddad, L. (2024). How leaves drink. "), spans("Leaves, 4", true)],
              in_text: [spans("(Haddad, 2024)")],
              number: null,
              language: "en",
            },
          ],
        },
      },
    });
    await page.getByRole("textbox", { name: words.field }).fill("10.1000/leaves");
    await page.getByRole("button", { name: words.find }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: words.volume }).fill("5");
    expect(await wcagViolations(page)).toEqual([]);
    await dialog.getByRole("button", { name: words.add }).click();
    await expect(page).toHaveURL(new RegExp(`/library/${DOCUMENT}`));
    expect(bodyOf(sent, "POST", "/v1/library/items/reference")).toMatchObject({ volume: "5" });

    await page.getByRole("button", { name: words.cite }).click();
    await expect(page.getByRole("dialog").getByText("(Haddad, 2024)")).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);
  });
}
