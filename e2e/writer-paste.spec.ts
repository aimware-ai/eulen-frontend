import { expect, test } from "@playwright/test";
import { guardFirefoxAriaReflection } from "./axe";
import { API_ORIGIN, signedIn } from "./session";

/**
 * Copying in Writer and pasting there, with real keys and the browser's own clipboard. Firefox hands a
 * page no clipboard format of the editor's, only its HTML, and the page crashed on it
 * (31-writer-architecture.md §10.3). Through the real app with stand-ins for eulen-backend.
 */

const ME = "00000000-0000-4000-8000-000000000001";
const id = (n: number) => `9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c${String(n)}`;
const [ESSAY, REFERENCE] = [54, 55].map(id);
const AT = "2027-01-02T09:00:00Z";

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
const blocks = [
  { type: "heading", level: 1, text: "Sleep" },
  {
    type: "paragraph",
    runs: [
      { text: "Rest helps " },
      { text: "(Hale & Osei, 2021)", reference: REFERENCE },
      { text: "." },
    ],
  },
  { type: "bullet_list", items: [[{ text: "First" }], [{ text: "Second" }]] },
  {
    type: "table",
    header: true,
    rows: [[[{ text: "Hours" }], [{ text: "Score" }]]],
  },
  { type: "paragraph", runs: [{ text: "End." }] },
];
const essay = {
  id: ESSAY,
  kind: "doc",
  title: "Essay on sleep",
  version: 2,
  updated_at: AT,
  content: { blocks },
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
  [`GET /v1/documents/${ESSAY}`]: essay,
  [`GET /v1/documents/${ESSAY}/proposals`]: [],
  [`GET /v1/documents/${ESSAY}/feedback`]: [],
};

// On one computer, one browser at a time (`--workers=1`): they share its clipboard.
test("text copied in Writer is pasted there as it was", async ({ page, browserName }) => {
  test.skip(
    browserName === "webkit",
    "Playwright's WebKit does not reach the clipboard from the keyboard on every system",
  );
  await guardFirefoxAriaReflection(page, browserName);
  await signedIn(page);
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
    preferred_language: "en",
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
  let saved: unknown = null;
  await page.route(`${API_ORIGIN}/v1/**`, async (route) => {
    const request = route.request();
    const name = `${request.method()} ${new URL(request.url()).pathname}`;
    if (name === `PATCH /v1/documents/${ESSAY}`) {
      const body: unknown = request.postDataJSON();
      saved = body;
      await route.fulfill({ json: { ...essay, ...Object(body), version: 3 } });
      return;
    }
    const body = name === "GET /v1/me" ? me : answers[name];
    await route.fulfill(
      body === undefined
        ? { status: 404, json: { error: { code: "not_found", message: null } } }
        : { json: body },
    );
  });
  await page.goto(`/writer/${ESSAY}`);
  await page.getByText("End.", { exact: true }).click({ timeout: 20_000 });
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+c");
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.getByText("First", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Something went wrong")).toBeHidden();
  await expect.poll(() => saved).toMatchObject({ content: { blocks: [...blocks, ...blocks] } });
});
