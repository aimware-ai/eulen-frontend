import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { underPolicy } from "./policy";
import { API_ORIGIN, signedIn } from "./session";

/**
 * A paper that was retracted after a student saved it stays in use, and every place that shows it says
 * so (founders, 2026-12-31): an answer's sources, the Library, cards and Writer. Through the real app and
 * router with stand-ins for eulen-backend, in both languages.
 */

const ME = "00000000-0000-4000-8000-000000000001";
const id = (n: number) => `9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c${String(n)}`;
const [PAPER, SOUND, THREAD, SET, ESSAY, REFERENCE] = [50, 51, 52, 53, 54, 55].map(id);
const AT = "2027-01-02T09:00:00Z";
const TITLE = "Sleep and exam results in first-year students";
const QUOTE = "Students who slept eight hours scored a third higher.";
const ANSWER = `Sleep helps [1]. So does spacing your study [2].`;

const matrix = {
  reasoning_ceiling: "highest",
  reasoning_levels: ["none", "low"],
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
const message = {
  author_user_id: ME,
  reasoning_content: null,
  branch_position: 1,
  branch_total: 1,
  created_at: AT,
};
const cite = (n: number, title: string, quote: string, retracted: boolean) => ({
  id: id(n),
  quote,
  document_title: title,
  page: null,
  bbox: null,
  char_start: 0,
  char_end: quote.length,
  source_retracted: retracted,
});
const paper = {
  id: PAPER,
  kind: "bookmark",
  title: TITLE,
  tags: ["psychology"],
  created_at: AT,
  reference: { authors: ["Hale, R.", "Osei, K."], year: 2021, venue: "Sleep Studies" },
  source_retracted: true,
};
const answers: Record<string, unknown> = {
  "GET /v1/capabilities": {
    tier: "max",
    held_tier: "max",
    status: "active",
    dormant: false,
    capabilities: matrix,
    reasoning: { levels: ["none", "low"], default: "low" },
    limits: [],
    costs: [],
    tiers: { idle: matrix, plus: matrix, pro: matrix, max: matrix },
    plans: [],
    default_interval: "year",
    tier_limits: { idle: [], plus: [], pro: [], max: [] },
    deep_research_runs_per_5d: { idle: null, plus: 1, pro: 2, max: null },
  },
  "GET /v1/capabilities/attachments": { accepted: [], max_per_message: 10 },
  "GET /v1/threads": { threads: [], next_cursor: null },
  "GET /v1/study-groups": [],
  "GET /v1/course-activity": [],
  "GET /v1/courses/mine": [],
  [`GET /v1/threads/${THREAD}`]: {
    thread: {
      id: THREAD,
      title: "Sleep before an exam",
      creator_user_id: ME,
      study_group_id: null,
      archived_at: null,
      created_at: AT,
      last_activity_at: AT,
    },
    messages: [
      {
        ...message,
        id: id(60),
        parent_message_id: null,
        role: "user",
        content: "Does sleep help before an exam?",
      },
      {
        ...message,
        id: id(61),
        parent_message_id: id(60),
        role: "assistant",
        content: ANSWER,
        citations: [
          cite(62, TITLE, QUOTE, true),
          cite(63, "Spacing and memory", "Spaced study lasted longer.", false),
        ],
        citation_markers: [1, 2].map((n) => ({
          start: ANSWER.indexOf(`[${String(n)}]`),
          end: ANSWER.indexOf(`[${String(n)}]`) + 3,
          citation_ids: [id(61 + n)],
        })),
      },
    ],
    turns: { running: null, queue: [] },
  },
  "GET /v1/library/items": [
    paper,
    { ...paper, id: SOUND, title: "Spacing and memory", source_retracted: false },
  ],
  "GET /v1/library/tags": [],
  [`GET /v1/library/items/${PAPER}`]: paper,
  [`GET /v1/card-sets/${SET}`]: {
    id: SET,
    title: "Sleep",
    kind: "flashcards",
    created_by: "assistant",
    created_at: AT,
    card_count: 1,
    due_count: 0,
    new_count: 1,
    source: { kind: "library_item", id: PAPER, source_retracted: true },
  },
  [`GET /v1/card-sets/${SET}/cards`]: [
    {
      id: id(64),
      kind: "flashcard",
      prompt: "How much higher did rested students score?",
      answer: "A third",
      evidence: { quote: QUOTE, title: TITLE, source_retracted: true },
      due: false,
      schedule: { state: "new", reps: 0, lapses: 0 },
    },
  ],
  [`GET /v1/card-sets/${SET}/attempts`]: [],
  "GET /v1/card-sets": [],
  [`GET /v1/documents/${ESSAY}`]: {
    id: ESSAY,
    kind: "doc",
    title: "Essay on sleep",
    version: 2,
    updated_at: AT,
    content: {
      blocks: [
        { type: "heading", level: 1, text: "Sleep" },
        {
          type: "paragraph",
          runs: [
            { text: "One study found that " },
            { text: "rest raises scores", citation: { chunk_id: PAPER, quote: QUOTE } },
            { text: ", as others say " },
            { text: "(Hale & Osei, 2021)", reference: REFERENCE, style: "apa" },
            { text: "." },
          ],
        },
        {
          type: "bibliography",
          style: "apa",
          entries: [
            { reference: REFERENCE, runs: [{ text: `Hale, R., & Osei, K. (2021). ${TITLE}.` }] },
          ],
        },
      ],
    },
    retracted_sources: [PAPER, REFERENCE],
  },
  [`GET /v1/documents/${ESSAY}/proposals`]: [],
  [`GET /v1/documents/${ESSAY}/feedback`]: [],
};

/** What the page broke of the policy production sends: nothing, in any of these. */
let broken: string[] = [];
test.afterEach(() => {
  expect(broken).toEqual([]);
});

async function open(page: Page, browserName: string, path: string, locale: "en" | "ar") {
  await guardFirefoxAriaReflection(page, browserName);
  await signedIn(page);
  broken = await underPolicy(page);
  const me = {
    id: ME,
    email: "student@eulen.test",
    email_verified: true,
    role: "student",
    display_name: "Sara",
    picture: null,
    presence_mode: "automatic",
    picture_suspended: false,
    residence: null,
    university: { id: id(70), name: "Northfield University" },
    major: { id: id(71), name: "Psychology" },
    country: "JO",
    academic_year: 1,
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
  };
  await page.route(`${API_ORIGIN}/v1/**`, async (route) => {
    const request = route.request();
    const name = `${request.method()} ${new URL(request.url()).pathname}`;
    const body = name === "GET /v1/me" ? me : answers[name];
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

/** Nothing wider than the window, and nothing against WCAG 2.2 AA. */
async function sound(page: Page): Promise<void> {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  expect(await wcagViolations(page)).toEqual([]);
}

for (const locale of ["en", "ar"] as const) {
  const ar = locale === "ar";
  const label = ar ? "بحث مسحوب" : "Retracted paper";
  const detail = ar
    ? /^سُحب البحث الوارد في هذا المصدر بعد نشره/u
    : /^The paper in this source was retracted after/u;
  test.describe(`a retracted paper, in ${locale}`, () => {
    test("is said under the answer, beside its title and in its panel", async ({
      page,
      browserName,
    }) => {
      await open(page, browserName, `/chat/${THREAD}`, locale);
      const line = page.getByRole("button", {
        name: ar ? "مصدران، أحدهما مسحوب" : "2 sources, 1 retracted",
      });
      // Before anything is opened.
      await expect(line).toBeVisible({ timeout: 20_000 });
      await line.click();
      await expect(page.getByText(label, { exact: true })).toHaveCount(1);
      await sound(page);
      await page.getByRole("button", { name: TITLE, exact: true }).click();
      await expect(page.getByText(detail)).toBeVisible();
      await sound(page);
    });

    test("is said in the Library, in the list and on its own page", async ({
      page,
      browserName,
    }) => {
      await open(page, browserName, "/library", locale);
      await expect(page.getByRole("link", { name: new RegExp(`${TITLE}.*${label}`) })).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText(label, { exact: true })).toHaveCount(1);
      await sound(page);
      await page.getByRole("link", { name: new RegExp(TITLE) }).click();
      await expect(page.getByText(detail)).toBeVisible();
      // The authors, then the year, along the interface's own direction.
      const at = await page.locator("dd", { hasText: "2021" }).evaluate((line) => {
        const text = [...line.childNodes].map((node) => node.textContent).join("");
        return ["Hale", "Osei", "2021"].map((word) => {
          const range = document.createRange();
          const node = line.firstChild;
          if (node === null) return 0;
          range.setStart(node, text.indexOf(word));
          range.setEnd(node, text.indexOf(word) + word.length);
          return range.getBoundingClientRect().left;
        });
      });
      expect(at).toEqual(at.toSorted((a, b) => (ar ? b - a : a - b)));
      await sound(page);
    });

    test("is said where a source is chosen for a message", async ({ page, browserName }) => {
      await open(page, browserName, `/chat/${THREAD}`, locale);
      const field = page.getByRole("textbox").or(page.getByRole("combobox")).last();
      await field.click({ timeout: 20_000 });
      await field.pressSequentially("@sleep");
      await expect(page.getByRole("option", { name: TITLE })).toContainText(label);
      await expect(page.getByRole("option", { name: "Spacing and memory" })).not.toContainText(
        label,
      );
      // And in the Sources panel, before and after it is ticked.
      await field.fill("");
      await page.getByRole("button", { name: ar ? "المصادر" : "Sources", exact: true }).click();
      await page.getByRole("tab", { name: ar ? "المكتبة" : "Library" }).click();
      const choice = page.getByRole("checkbox", { name: TITLE });
      await expect(choice).toHaveAccessibleDescription(label);
      await choice.click();
      await expect(choice).toBeChecked();
      await expect(choice).toHaveAccessibleDescription(label);
    });

    test("is said of one chosen with @ that the panel does not list", async ({
      page,
      browserName,
    }) => {
      await open(page, browserName, `/chat/${THREAD}`, locale);
      const field = page.getByRole("textbox").or(page.getByRole("combobox")).last();
      await field.click({ timeout: 20_000 });
      await field.pressSequentially("@sleep");
      await page.getByRole("option", { name: TITLE }).click();
      // The panel's own list, which shows a few: none of them this one.
      await page.route(
        (url) => url.pathname === "/v1/library/items" && !url.searchParams.has("query"),
        (route) => route.fulfill({ json: [] }),
      );
      await page.getByRole("button", { name: ar ? /^المصادر/ : /^Sources/ }).click();
      await page.getByRole("tab", { name: ar ? "المكتبة" : "Library" }).click();
      const choice = page.getByRole("checkbox", { name: TITLE });
      await expect(choice).toBeChecked();
      await expect(choice).toHaveAccessibleDescription(label);
    });

    test("is said on cards made from it", async ({ page, browserName }) => {
      await open(page, browserName, `/cards/${SET}`, locale);
      // The set's source, and the words the card is from.
      await expect(page.getByText(label, { exact: true })).toHaveCount(2, { timeout: 20_000 });
      await sound(page);
    });

    test("is marked where Writer cites it, and said under the page", async ({
      page,
      browserName,
    }) => {
      await open(page, browserName, `/writer/${ESSAY}`, locale);
      await expect(
        page.getByText(ar ? "يستشهد ببحث مسحوب" : "Cites a retracted paper"),
      ).toBeVisible({ timeout: 20_000 });
      // The words that rest on it, the reference in the text, and its entry in the list.
      await expect(page.locator(".eulen-writer-cited[data-retracted]")).toHaveCount(1);
      await expect(page.locator(".eulen-writer-reference")).toContainText(label);
      const entry = page.locator(".eulen-writer-bibliography").getByText(label);
      await expect(entry).toBeVisible();
      // The list's hanging indent stops at the label, whose words were drawn over its icon.
      await expect(entry).toHaveCSS("text-indent", "0px");
      await sound(page);
      // What is copied is the student's text: none of the words Eulen says about it.
      await page.locator(".eulen-writer-h1").click();
      await page.keyboard.press("ControlOrMeta+a");
      const copied = await page.locator("[data-slate-editor]").evaluate((editor) => {
        const event = new ClipboardEvent("copy", {
          clipboardData: new DataTransfer(),
          bubbles: true,
          cancelable: true,
        });
        editor.dispatchEvent(event);
        return ["text/plain", "text/html"].map((type) => event.clipboardData?.getData(type));
      });
      expect(copied[0]).toContain("as others say (Hale & Osei, 2021).\n");
      expect(copied[0]).toContain(`\nHale, R., & Osei, K. (2021). ${TITLE}.\n`);
      for (const each of copied) expect(each).not.toContain(label);
      // Cutting it takes it out of the text too.
      await page.keyboard.press("ControlOrMeta+x");
      await expect(page.locator("[data-slate-editor]")).not.toContainText(TITLE);
    });
  });
}
