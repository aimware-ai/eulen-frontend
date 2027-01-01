/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection } from "./axe";
import { underPolicy } from "./policy";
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
/** What the essay ends in, after the caret: an object. */
const references = {
  type: "bibliography",
  entries: [
    { reference: REFERENCE, runs: [{ text: "Hale & Osei. Sleep and rest." }], listed: true },
  ],
};
const content: { blocks: unknown[] } = { blocks: [...blocks, references] };
const essay = {
  id: ESSAY,
  kind: "doc",
  title: "Essay on sleep",
  version: 2,
  updated_at: AT,
  content,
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

async function afterTheText(page: Page): Promise<void> {
  await page.getByText("End.", { exact: true }).first().click({ timeout: 20_000 });
  await page.keyboard.press("End");
}

/** Copies from the start of the first place to the end of the last, each a place the caret can stand. */
async function copyBetween(page: Page, first: string, last: string): Promise<void> {
  await page.getByRole("textbox", { name: "Document text" }).evaluate(
    (editor, [from, to]) => {
      if (editor instanceof HTMLElement) editor.focus();
      const start = editor.querySelector(from)?.firstChild;
      const end = [...editor.querySelectorAll(to)].at(-1)?.firstChild;
      if (!(start instanceof Text) || !(end instanceof Text)) throw new Error("No such place");
      // An object's one place is a character the page never shows: the caret stands before it.
      const at = end.parentElement?.closest("[data-slate-void]") === null ? end.length : 0;
      getSelection()?.setBaseAndExtent(start, 0, end, at);
    },
    [first, last] as const,
  );
  // The editor learns what is selected up to 100 ms later, and says nothing when it has.
  await page.waitForTimeout(300);
  await page.keyboard.press("ControlOrMeta+c");
}

/** The essay open, with the caret after its last words: what is saved of it, and what broke the policy. */
async function open(page: Page, browserName: string) {
  await guardFirefoxAriaReflection(page, browserName);
  await signedIn(page);
  const broken = await underPolicy(page);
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
  await afterTheText(page);
  return { broken, saved: () => saved };
}

// On one computer, one browser at a time (`--workers=1`): they share its clipboard.
test("text copied in Writer is pasted there as it was", async ({ page, browserName }) => {
  test.skip(
    browserName === "webkit",
    "Playwright's WebKit does not reach the clipboard from the keyboard on every system",
  );
  const { broken, saved } = await open(page, browserName);
  // All of it, to the object it ends in and no further: there the editor makes its copy anew.
  await copyBetween(page, "[data-slate-string]", "[data-slate-void] [data-slate-zero-width]");
  await afterTheText(page);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.getByText("First", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Something went wrong")).toBeHidden();
  await expect.poll(saved).toMatchObject({
    content: { blocks: [...blocks, ...blocks, references, references] },
  });
  expect(broken).toEqual([]);
});

test("cells copied from a table are pasted as a table", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "As above");
  const { broken, saved } = await open(page, browserName);
  await copyBetween(page, "tr [data-slate-string]", "tr [data-slate-string]");
  await afterTheText(page);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.getByText("Hours", { exact: true })).toHaveCount(2);
  await expect.poll(saved).toMatchObject({
    content: { blocks: [...blocks, { type: "table", rows: blocks[3]?.rows }, references] },
  });
  expect(broken).toEqual([]);
});

test("text changed in another page keeps its structure", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "As above");
  const held = content.blocks;
  const kinds = [
    { type: "heading", level: 2, text: "Method" },
    {
      type: "paragraph",
      runs: [
        { text: "Rest " },
        { text: "helps", bold: true },
        { text: ", see " },
        { text: "the study", link: "https://example.org/" },
        { text: " " },
        { text: "(Hale & Osei, 2021)", reference: REFERENCE },
        { text: "." },
      ],
    },
    { type: "numbered_list", items: [[{ text: "One" }], [{ text: "Two" }]] },
    {
      type: "table",
      header: true,
      rows: [
        [[{ text: "Hours" }], [{ text: "Score" }]],
        [[{ text: "8" }], []],
      ],
    },
    { type: "code", text: "a = 1\nb = 2" },
  ];
  const all = [...kinds, { type: "paragraph", runs: [{ text: "End." }] }];
  content.blocks = all;
  try {
    const { broken, saved } = await open(page, browserName);
    await copyBetween(page, "[data-slate-string]", "[data-slate-string]");
    const other = await page.context().newPage();
    await other.setContent("<div contenteditable style='min-height:20px'></div>");
    const field = other.locator("div").first();
    await field.click();
    await other.keyboard.press("ControlOrMeta+v");
    await expect(field).toContainText("End.");
    await other.keyboard.press("ControlOrMeta+End");
    await other.keyboard.type(" Changed.");
    // Written where the editor held only the caret.
    await field.locator("td, th").last().click();
    await other.keyboard.type("90");
    await other.keyboard.press("ControlOrMeta+a");
    await other.keyboard.press("ControlOrMeta+c");
    await other.close();
    await page.bringToFront();
    await afterTheText(page);
    await page.keyboard.press("Enter");
    await page.keyboard.press("ControlOrMeta+v");
    await expect(page.getByText("Changed.")).toBeVisible();
    // A citation comes back as its words: they are all the other page could change.
    const [heading, said, list, table, code] = kinds;
    const words = {
      type: "paragraph",
      runs: [...(said?.runs?.slice(0, 4) ?? []), { text: " (Hale & Osei, 2021)." }],
    };
    await expect.poll(saved).toMatchObject({
      content: {
        blocks: [
          ...all,
          heading,
          words,
          list,
          {
            ...table,
            rows: [
              [[{ text: "Hours" }], [{ text: "Score" }]],
              [[{ text: "8" }], [{ text: "90" }]],
            ],
          },
          code,
          { type: "paragraph", runs: [{ text: "End. Changed." }] },
        ],
      },
    });
    expect(broken).toEqual([]);
  } finally {
    content.blocks = held;
  }
});

test("code copied from another page keeps its lines", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "As above");
  const { broken, saved } = await open(page, browserName);
  const other = await page.context().newPage();
  await other.setContent(
    "<p>Try this:</p><div><div><pre><code>def f():\n    if x:\n\n        return 1</code></pre></div></div><p>After.</p>",
  );
  await other.getByText("Try this:").click();
  await other.keyboard.press("ControlOrMeta+a");
  await other.keyboard.press("ControlOrMeta+c");
  await other.close();
  await page.bringToFront();
  await afterTheText(page);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.getByText("After.", { exact: true })).toBeVisible();
  await expect.poll(saved).toMatchObject({
    content: {
      blocks: [
        ...blocks,
        { type: "paragraph", runs: [{ text: "Try this:" }] },
        { type: "code", text: "def f():\n    if x:\n\n        return 1" },
        { type: "paragraph", runs: [{ text: "After." }] },
        references,
      ],
    },
  });
  expect(broken).toEqual([]);
});

test("another page's text is pasted with its structure, and nothing in it runs", async ({
  page,
  browserName,
}) => {
  const { broken, saved } = await open(page, browserName);
  const fetched: string[] = [];
  page.on("request", (request) => fetched.push(new URL(request.url()).pathname));
  const html = `<h2>From the web</h2><p>Some <span style="font-weight:700">bold</span> words, <a href="https://example.org/">a link</a>.</p><ul><li>One</li></ul><img src="/stolen.png" onerror="document.title='ran'"><script>document.title='ran'</script>`;
  if (browserName === "webkit") {
    await page.keyboard.press("Enter");
    // The event the editor reads there, as the keyboard does not reach the clipboard.
    await page.getByRole("textbox", { name: "Document text" }).evaluate((editor, copied) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/html", copied);
      editor.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
      );
    }, html);
  } else {
    await page.evaluate((copied) => {
      const copy = (event: ClipboardEvent) => {
        event.clipboardData?.setData("text/html", copied);
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      window.addEventListener("copy", copy, { capture: true, once: true });
    }, html);
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("ControlOrMeta+c");
    await afterTheText(page);
    await page.keyboard.press("Enter");
    await page.keyboard.press("ControlOrMeta+v");
  }
  await expect(page.getByRole("heading", { name: "From the web" })).toBeVisible();
  await expect.poll(saved).toMatchObject({
    content: {
      blocks: [
        ...blocks,
        { type: "heading", level: 2, text: "From the web" },
        {
          type: "paragraph",
          runs: [
            { text: "Some " },
            { text: "bold", bold: true },
            { text: " words, " },
            { text: "a link", link: "https://example.org/" },
            { text: "." },
          ],
        },
        { type: "bullet_list", items: [[{ text: "One" }]] },
        references,
      ],
    },
  });
  expect(fetched).not.toContain("/stolen.png");
  expect(await page.title()).not.toBe("ran");
  // WebKit alone reports the inline style it drops as it reads one; the reader puts it back.
  const reported = browserName === "webkit" ? /^style-src-attr/ : /^$/;
  expect(broken.filter((what) => !reported.test(what))).toEqual([]);
});

/** The caret's place in an object of a kind. */
const place = (kind: string) => `.eulen-writer-${kind} [data-slate-zero-width]`;
/** The same words as plain text and as HTML. */
const both = (words: string) => [words, words];

test("the source of a diagram is the document's again after an undo", async ({
  page,
  browserName,
}) => {
  const held = content.blocks;
  const spec = "graph TD; A-->B";
  content.blocks = [
    { type: "diagram", format: "mermaid", spec },
    { type: "paragraph", runs: [{ text: "End." }] },
  ];
  try {
    await open(page, browserName);
    await page.getByText("Diagram source").first().click();
    const source = page.getByRole("textbox", { name: "Diagram source" });
    // With the mouse and the keys: a click once put the caret back in the document.
    await source.click();
    await page.waitForTimeout(300);
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("C");
    await page.keyboard.press("Enter");
    await page.keyboard.type("C-->D");
    await expect(source).toHaveValue("graph TD; A-->C\nC-->D");
    await page.getByRole("button", { name: "Update diagram" }).click();
    await expect(page.getByRole("button", { name: "Update diagram" })).toBeDisabled();
    // The button that had the focus can no longer hold it.
    await expect(source).toBeFocused();
    await afterTheText(page);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(source).toHaveValue(spec);
  } finally {
    content.blocks = held;
  }
});

/** What each object of a document says in another app, copied alone and with the words before it. */
test("an object copied from Writer says in another app what it says here", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "As above");
  const held = content.blocks;
  content.blocks = [
    {
      type: "paragraph",
      runs: [
        { text: "See " },
        { text: "(Hale & Osei, 2021)", reference: REFERENCE },
        { text: " and " },
        { text: "E=mc^2", math: true },
        { text: " here." },
      ],
    },
    { type: "math", tex: "x^2" },
    { type: "math", tex: "y^2" },
    { type: "diagram", format: "mermaid", spec: "graph TD; A-->B" },
    { type: "of_a_later_version" },
    { type: "paragraph", runs: [{ text: "End." }] },
    references,
  ];
  try {
    await open(page, browserName);
    await expect(page.locator(".katex")).toHaveCount(3);
    // Typed and not put in the document: what is copied is what the document holds.
    await page.getByText("Diagram source").first().click();
    const source = page.getByRole("textbox", { name: "Diagram source" });
    await source.fill("a draft");
    await page.evaluate(() => {
      document.addEventListener(
        "paste",
        (event) => {
          const copied = event.clipboardData;
          document.body.dataset["plain"] = copied?.getData("text/plain") ?? "";
          document.body.dataset["html"] = copied?.getData("text/html") ?? "";
          event.preventDefault();
          event.stopImmediatePropagation();
        },
        { capture: true },
      );
    });
    const reader = await page.context().newPage();
    await page.bringToFront();
    const said = async (first: string, last: string) => {
      await copyBetween(page, first, last);
      await page.keyboard.press("ControlOrMeta+v");
      const [plain, html] = await page.evaluate(() => {
        const copied = document.body.dataset;
        return [copied["plain"] ?? "", copied["html"] ?? ""] as const;
      });
      const words = await reader.evaluate((copied) => {
        const { body } = new DOMParser().parseFromString(copied, "text/html");
        // As an Arabic page shows it: source, which reads from left to right, and blocks on lines.
        document.body.dir = "rtl";
        document.body.replaceChildren(...body.childNodes);
        const directions = [...document.querySelectorAll("[dir='ltr']")];
        document.body.dataset["ltr"] = directions.map((each) => each.textContent).join("|");
        return document.body.innerText;
      }, html);
      return [plain.trim(), words.replaceAll("\uFEFF", "").trim()];
    };
    const leftToRight = () => reader.evaluate(() => document.body.dataset["ltr"]);
    const formula =
      '[class*="eulen-writer-inline"]:not(.eulen-writer-reference) [data-slate-zero-width]';
    expect(await said(place("reference"), place("reference"))).toEqual(both("(Hale & Osei, 2021)"));
    expect(await said(formula, formula)).toEqual(both("E=mc^2"));
    expect(await leftToRight()).toBe("E=mc^2");
    const [, apart] = await said(place("math"), place("math"));
    expect(apart).toMatch(/^x\^2\n+y\^2$/);
    expect(await leftToRight()).toBe("x^2|y^2");
    expect(await said(place("diagram"), place("diagram"))).toEqual(both("graph TD; A-->B"));
    expect(await leftToRight()).toBe("graph TD; A-->B");
    expect(await said(place("bibliography"), place("bibliography"))).toEqual(
      both("Hale & Osei. Sleep and rest."),
    );
    expect(await said(place("other"), place("other"))).toEqual(both(""));
    expect(await said(place("reference"), formula)).toEqual(both("(Hale & Osei, 2021) and E=mc^2"));
    expect(await said("[data-slate-string]", formula)).toEqual(
      both("See (Hale & Osei, 2021) and E=mc^2"),
    );
  } finally {
    content.blocks = held;
  }
});
