/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, dropConnection, newStudent, putOnPlan, type Session } from "./backend";

/**
 * The Writer against a real eulen-backend (31-writer-architecture.md §12, 32-writer.md): a document
 * written in the editor and saved as it is typed, in English and Arabic; Eulen's suggestion reviewed as
 * tracked changes, one change accepted and one rejected; the history read and an earlier version
 * restored; a change made elsewhere met as a conflict; a dropped connection; a plan without suggestions;
 * the download; delete with Undo and from the list of deleted documents; feedback, and feedback
 * compared after an edit; and a reference cited, with its bibliography. Every claim is checked against what the backend stores. The
 * suggestion is the backend's own drafting, answered by the scripted provider
 * (`provider/server.mjs`, `draftFor`), and so is the feedback (`feedbackFor`).
 */

/** The scripted provider's words (`draftFor`). */
const DRAFT_REWRITE = "Eulen's clearer version of this part.";
const DRAFT_ADDED = "A short conclusion, drafted by Eulen.";

const runSchema = z.object({ text: z.string() }).loose();
const blockSchema = z
  .object({
    type: z.string(),
    text: z.string().optional(),
    level: z.number().optional(),
    runs: z.array(runSchema).optional(),
    items: z.array(z.array(runSchema)).optional(),
  })
  .loose();
const documentSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  version: z.number(),
  content: z.object({ blocks: z.array(blockSchema) }),
});
const revisionSchema = z.object({
  id: z.uuid(),
  origin: z.string(),
  instruction: z.string().nullable().optional(),
  restored_from: z.uuid().nullable().optional(),
});

const stored = async (session: Session, id: string) =>
  documentSchema.parse(await apiGet(session, `/v1/documents/${id}`));
const revisions = async (session: Session, id: string) =>
  z.array(revisionSchema).parse(await apiGet(session, `/v1/documents/${id}/revisions`));

/** The document's words, block by block, as the backend stores them. */
function words(document: z.output<typeof documentSchema>): string[] {
  return document.content.blocks.map((block) =>
    block.text !== undefined
      ? block.text
      : block.runs !== undefined
        ? block.runs.map((run) => run.text).join("")
        : (block.items ?? []).map((item) => item.map((run) => run.text).join("")).join(" | "),
  );
}

async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

/** A document made through the API, with paragraphs of `texts`. */
async function writeDocument(session: Session, title: string, texts: string[]) {
  const response = await fetch(`${API}/v1/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: "doc",
      title,
      content: { blocks: texts.map((text) => ({ type: "paragraph", runs: [{ text }] })) },
    }),
  });
  expect(response.status, await response.clone().text()).toBe(201);
  return documentSchema.parse(await response.json());
}

const editorOf = (page: Page) => page.getByRole("textbox", { name: "Document text" });

async function savedAfterTyping(page: Page) {
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
}

test("a new document is written, formatted and saved as it is typed, in English and Arabic", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await openApp(page, student, "/writer");
  await expect(page.getByRole("heading", { name: "No documents yet" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);

  await page.getByRole("button", { name: "New document" }).click();
  await expect(page).toHaveURL(/\/writer\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1) ?? "";
  await expect(page.getByRole("heading", { level: 1, name: "Untitled document" })).toBeVisible();

  const editor = editorOf(page);
  await editor.click();
  // The text style is one menu in the toolbar's row; choosing from it leaves the cursor in the text.
  await page.getByRole("combobox", { name: "Text style" }).click();
  await page.getByRole("option", { name: "Heading 1" }).click();
  await expect(editor).toBeFocused();
  await page.keyboard.type("Photosynthesis");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Plants turn light into ");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("chemical energy");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type(".");
  await page.keyboard.press("Enter");
  await page.keyboard.type("تحدث عملية البناء الضوئي في البلاستيدات الخضراء.");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("Water");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Carbon dioxide");
  await savedAfterTyping(page);

  const document = await stored(student, id);
  expect(document.content.blocks.map((block) => block.type)).toEqual([
    "heading",
    "paragraph",
    "paragraph",
    "bullet_list",
  ]);
  expect(words(document)).toEqual([
    "Photosynthesis",
    "Plants turn light into chemical energy.",
    "تحدث عملية البناء الضوئي في البلاستيدات الخضراء.",
    "Water | Carbon dioxide",
  ]);
  expect(document.content.blocks[1]?.runs?.[1]).toMatchObject({
    text: "chemical energy",
    bold: true,
  });
  // Each block reads in its own direction: the Arabic paragraph right to left inside an English page.
  const arabic = editor.getByText("تحدث عملية البناء الضوئي", { exact: false });
  expect(await arabic.evaluate((element) => getComputedStyle(element).direction)).toBe("rtl");

  // Renamed in place; what the list shows is the backend's.
  await page.getByRole("button", { name: "Rename" }).click();
  const title = page.getByRole("textbox", { name: "Document title" });
  await title.fill("Biology notes");
  await title.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Biology notes" })).toBeVisible();
  await expect.poll(async () => (await stored(student, id)).title).toBe("Biology notes");

  // A reload shows what was saved.
  await page.reload();
  await expect(editorOf(page)).toContainText("Plants turn light into chemical energy.");
  expect(await wcagViolations(page)).toEqual([]);
});

test("Eulen's suggestion is reviewed as tracked changes: one accepted, one rejected, then undone from history", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await putOnPlan(student, "plus");
  const made = await writeDocument(student, "Essay draft", [
    "My first paragraph is long and unclear.",
    "My second paragraph stays.",
  ]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText("My second paragraph stays.");

  await page.getByRole("button", { name: "Ask Eulen" }).click();
  const ask = page.getByRole("region", { name: "Ask Eulen for a change" });
  await ask
    .getByRole("textbox", { name: "What should change?" })
    .fill("Make it clearer and add a conclusion");
  await ask.getByRole("radio", { name: "The whole document" }).check();
  await ask.getByRole("button", { name: "Ask" }).click();

  // Nothing changes until the student decides.
  const review = page.getByRole("region", { name: "Eulen’s suggestion" });
  await expect(review).toBeVisible({ timeout: 30_000 });
  await expect(review).toContainText("You asked: “⁨Make it clearer and add a conclusion⁩”");
  expect(words(await stored(student, made.id))).toEqual([
    "My first paragraph is long and unclear.",
    "My second paragraph stays.",
  ]);
  expect(await wcagViolations(page)).toEqual([]);

  const first = review.getByRole("group", { name: "Change 1 of 2" });
  const second = review.getByRole("group", { name: "Change 2 of 2" });
  await expect(first).toContainText(DRAFT_REWRITE);
  await expect(second).toContainText(DRAFT_ADDED);
  await first.getByRole("button", { name: "Accept" }).click();
  await second.getByRole("button", { name: "Reject" }).click();
  await review.getByRole("button", { name: "Finish review" }).click();

  await expect(page.getByRole("region", { name: "Notifications" })).toContainText(
    "Suggestion applied",
  );
  await expect(editorOf(page)).toContainText(DRAFT_REWRITE);
  const applied = await stored(student, made.id);
  expect(words(applied)).toEqual([DRAFT_REWRITE, "My second paragraph stays."]);
  const history = await revisions(student, made.id);
  expect(history[0]).toMatchObject({
    origin: "assistant",
    instruction: "Make it clearer and add a conclusion",
  });

  // The history says who changed what; the version before Eulen's change is restored.
  await page.getByRole("button", { name: "History" }).click();
  const versions = page.getByRole("list", { name: "Versions" });
  await expect(versions).toContainText("Eulen’s change");
  await expect(versions).toContainText("You asked: “⁨Make it clearer and add a conclusion⁩”");
  expect(await wcagViolations(page)).toEqual([]);
  await versions.getByRole("button", { name: /Created/ }).click();
  await page.getByRole("button", { name: "Restore this version" }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText(
    "Version restored",
  );
  await expect(editorOf(page)).toContainText("My first paragraph is long and unclear.");
  expect(words(await stored(student, made.id))).toEqual([
    "My first paragraph is long and unclear.",
    "My second paragraph stays.",
  ]);
  const after = await revisions(student, made.id);
  expect(after[0]?.restored_from).toBe(after.at(-1)?.id);
});

test("on a plan without suggestions, Ask Eulen is shown locked, with the way to the plans", async ({
  page,
}) => {
  const student = await newStudent();
  const made = await writeDocument(student, "Idle notes", ["A paragraph."]);
  await openApp(page, student, `/writer/${made.id}`);
  await page.getByRole("button", { name: "Ask Eulen" }).click();
  const ask = page.getByRole("region", { name: "Ask Eulen for a change" });
  await expect(ask).toContainText("Not in your plan");
  await expect(ask.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
  await expect(ask.getByRole("textbox")).toHaveCount(0);
});

test("a change saved elsewhere meanwhile is met as a conflict, and keeping mine keeps both in the history", async ({
  page,
}) => {
  const student = await newStudent();
  const made = await writeDocument(student, "Shared notes", ["Original words."]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText("Original words.");

  // Another device saves first.
  const elsewhere = await fetch(`${API}/v1/documents/${made.id}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${student.accessToken}`,
      "Content-Type": "application/json",
      "If-Match": String(made.version),
    },
    body: JSON.stringify({
      content: { blocks: [{ type: "paragraph", runs: [{ text: "Words from another device." }] }] },
    }),
  });
  expect(elsewhere.status).toBe(200);

  await editorOf(page).click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" Mine too.");
  const banner = page.getByText("This document was changed somewhere else");
  await expect(banner).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Keep my version" }).click();
  await savedAfterTyping(page);
  expect(words(await stored(student, made.id))).toEqual(["Original words. Mine too."]);
  // Nothing lost: the other device's words are a revision of their own.
  const history = await revisions(student, made.id);
  expect(history).toHaveLength(3);
});

test("a dropped connection keeps the change in the tab and saves it when the connection is back", async ({
  page,
}) => {
  const student = await newStudent();
  const made = await writeDocument(student, "Offline notes", ["Before."]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText("Before.");
  await editorOf(page).click();
  await page.keyboard.press("ControlOrMeta+End");
  await dropConnection(10_000);
  await page.keyboard.type(" After.");
  await expect(page.getByText(/^Offline\. Your changes are kept in this tab/).first()).toBeVisible({
    timeout: 20_000,
  });
  // Kept in the tab while the connection is down: a reload now would lose none of it.
  const kept = await page.evaluate(() =>
    Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith("eulen.writer.unsaved."))
      .map((key) => window.sessionStorage.getItem(key) ?? ""),
  );
  expect(kept.join("")).toContain("Before. After.");
  expect(words(await stored(student, made.id))).toEqual(["Before."]);
  // Saved on its own once the connection is back.
  await expect
    .poll(async () => words(await stored(student, made.id)), { timeout: 60_000 })
    .toEqual(["Before. After."]);
  await savedAfterTyping(page);
});

test("a document is downloaded as Word, deleted, and brought back with Undo", async ({ page }) => {
  const student = await newStudent();
  const made = await writeDocument(student, "Report", ["Findings."]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText("Findings.");

  await page.getByRole("button", { name: "Download" }).click();
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("menuitem", { name: "Word document (.docx)" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.docx$/);

  await page.getByRole("button", { name: /^More for .*Report/ }).click();
  await page.getByRole("menuitem", { name: "Delete document" }).click();
  await expect(page).toHaveURL(/\/writer$/);
  const notifications = page.getByRole("region", { name: "Notifications" });
  await expect(notifications).toContainText("deleted");
  const gone = await fetch(`${API}/v1/documents/${made.id}`, {
    headers: { Authorization: `Bearer ${student.accessToken}` },
  });
  expect(gone.status).toBe(404);
  await notifications.getByRole("button", { name: "Undo" }).click();
  await expect(notifications).toContainText("is back");
  await expect(page.getByRole("link", { name: /Report/ })).toBeVisible();
  expect((await stored(student, made.id)).title).toBe("Report");
});

test("the whole path works from the keyboard alone: write, format, ask, review, apply", async ({
  page,
}) => {
  const student = await newStudent();
  await putOnPlan(student, "plus");
  const made = await writeDocument(student, "Keyboard essay", ["A first paragraph."]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText("A first paragraph.");

  // Into the text by Tab, past the toolbar's single stop.
  await page.getByRole("toolbar", { name: "Formatting" }).getByRole("button").first().focus();
  await page.keyboard.press("Tab");
  await expect(editorOf(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+i");
  await page.keyboard.type("Typed by keyboard");
  await savedAfterTyping(page);
  expect((await stored(student, made.id)).content.blocks[1]?.runs?.[0]).toMatchObject({
    text: "Typed by keyboard",
    italic: true,
  });

  // Ask Eulen by keyboard; Ctrl/⌘+Enter asks.
  await page.getByRole("button", { name: "Ask Eulen" }).focus();
  await page.keyboard.press("Enter");
  const field = page.getByRole("textbox", { name: "What should change?" });
  await expect(field).toBeFocused();
  await page.keyboard.type("Make it clearer");
  await page.keyboard.press("ControlOrMeta+Enter");

  const review = page.getByRole("region", { name: "Eulen’s suggestion" });
  await expect(review).toBeVisible({ timeout: 30_000 });
  await review.getByRole("button", { name: "Accept all" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(review.getByRole("button", { name: "Finish review" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText(
    "Suggestion applied",
  );
  await expect(editorOf(page)).toContainText("Eulen's clearer version of this part.");
});

test("feedback quotes the document, changes nothing in it, and is compared after an edit", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await putOnPlan(student, "plus");
  const FIRST = "Plants turn light into chemical energy.";
  const made = await writeDocument(student, "Photosynthesis essay", [FIRST, "They need water."]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText(FIRST);

  await page.getByRole("button", { name: "Feedback", exact: true }).click();
  const panel = page.getByRole("region", { name: "Feedback" });
  await panel
    .getByRole("textbox", { name: "Instructions (optional)" })
    .fill("Explain photosynthesis with an example.");
  await panel.getByRole("button", { name: "Get feedback" }).click();
  await expect(panel).toContainText("A clear start.", { timeout: 30_000 });
  await expect(panel).toContainText("Developing");
  // The document's own words are quoted; words it does not hold are never shown as its own.
  await expect(panel.locator("blockquote")).toHaveText([FIRST]);
  await expect(panel).not.toContainText("Words the document never held.");
  await panel.getByRole("button", { name: "Show in document" }).click();
  await expect
    .poll(() => page.evaluate(() => window.getSelection()?.toString()))
    .toContain("Plants turn light into chemical energy");
  expect(await wcagViolations(page)).toEqual([]);
  expect(await stored(student, made.id)).toMatchObject({
    version: made.version,
    content: made.content,
  });

  await editorOf(page).click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" A leaf in the sun is one example.");
  await expect.poll(async () => (await stored(student, made.id)).version).toBeGreaterThan(1);
  await panel.getByRole("button", { name: "Get feedback again" }).click();
  await panel.getByRole("button", { name: /^Get feedback/ }).click();
  await expect(panel).toContainText("Clearer than last time.", { timeout: 30_000 });
  await expect(panel).toContainText("Was Developing");
  await expect(panel).toContainText("The first sentence is shorter.");

  const kept = z
    .array(z.object({ id: z.uuid(), compared_with_id: z.uuid().nullable() }))
    .parse(await apiGet(student, `/v1/documents/${made.id}/feedback`));
  expect(kept).toHaveLength(2);
  expect(kept[0]?.compared_with_id).toBe(kept[1]?.id);
});

/** Whether the words the page has selected are in view, clear of whatever scrolls them. */
async function selectionInView(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const selection = window.getSelection();
    if (selection === null || selection.isCollapsed) return false;
    const box = selection.getRangeAt(0).getBoundingClientRect();
    let top = 0;
    let bottom = window.innerHeight;
    let left = 0;
    let right = window.innerWidth;
    for (
      let element = selection.getRangeAt(0).startContainer.parentElement;
      element !== null;
      element = element.parentElement
    ) {
      if (getComputedStyle(element).overflowY === "visible") continue;
      const view = element.getBoundingClientRect();
      top = Math.max(top, view.top);
      bottom = Math.min(bottom, view.bottom);
      left = Math.max(left, view.left);
      right = Math.min(right, view.right);
    }
    return box.top >= top && box.bottom <= bottom && box.left >= left && box.right <= right;
  });
}

for (const [where, width] of [
  ["beside the document", 1280],
  ["above the document, in narrow space", 420],
] as const) {
  test(`feedback's quote is brought into view from anywhere in a long document, with the panel ${where}`, async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await newStudent();
    await putOnPlan(student, "plus");
    const made = await writeDocument(
      student,
      "A long essay",
      Array.from(
        { length: 60 },
        (_, at) => `Paragraph ${at + 1}. ${"Leaves hold water. ".repeat(12)}`,
      ),
    );
    await page.setViewportSize({ width, height: 800 });
    await openApp(page, student, `/writer/${made.id}`);
    await expect(editorOf(page)).toContainText("Paragraph 60.");
    if (width >= 1000) {
      await page.getByRole("button", { name: "Feedback", exact: true }).click();
    } else {
      await page.getByRole("button", { name: /^More for .*A long essay/ }).click();
      await page.getByRole("menuitem", { name: "Feedback" }).click();
    }
    const panel = page.getByRole("region", { name: "Feedback" });
    await panel.getByRole("button", { name: "Get feedback" }).click();
    const show = panel.getByRole("button", { name: "Show in document" });
    await expect(show).toBeVisible({ timeout: 30_000 });
    // The scripted feedback quotes the document's first line: the page is read at its end, far from it.
    await editorOf(page).getByText("Paragraph 60.").scrollIntoViewIfNeeded();
    await show.dispatchEvent("click");
    await expect
      .poll(() => page.evaluate(() => window.getSelection()?.toString()))
      .toContain("Paragraph 1.");
    await expect.poll(() => selectionInView(page)).toBe(true);
  });
}

for (const [language, quoted] of [
  ["English", "Stomata close"],
  ["Arabic", "تنغلق الثغور عند الجفاف"],
] as const) {
  test(`feedback's quote is brought into view across a table wider than the page, in ${language}`, async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await newStudent();
    await putOnPlan(student, "plus");
    const filler = language === "Arabic" ? "ورق" : "Leaf";
    const paragraphs = Array.from({ length: 30 }, () => ({
      type: "paragraph",
      runs: [{ text: `${filler} `.repeat(20).trim() }],
    }));
    const row = Array.from({ length: 12 }, (_, at) => [{ text: at === 9 ? quoted : filler }]);
    const response = await fetch(`${API}/v1/documents`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${student.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "doc",
        title: "A wide table",
        content: { blocks: [...paragraphs, { type: "table", rows: [row] }, ...paragraphs] },
      }),
    });
    expect(response.status, await response.clone().text()).toBe(201);
    const { id } = z.object({ id: z.uuid() }).parse(await response.json());
    await page.setViewportSize({ width: 420, height: 800 });
    await openApp(page, student, `/writer/${id}`);
    await expect(editorOf(page)).toContainText(quoted);
    await page.getByRole("button", { name: /^More for .*A wide table/ }).click();
    await page.getByRole("menuitem", { name: "Feedback" }).click();
    const panel = page.getByRole("region", { name: "Feedback" });
    await panel.getByRole("textbox", { name: "Instructions (optional)" }).fill(`Quote: ${quoted}`);
    await panel.getByRole("button", { name: "Get feedback" }).click();
    const show = panel.getByRole("button", { name: "Show in document" });
    await expect(show).toBeVisible({ timeout: 30_000 });
    await show.dispatchEvent("click");
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(quoted);
    await expect.poll(() => selectionInView(page)).toBe(true);
  });
}

test("a reference is cited in the text and listed in the bibliography, as the backend writes it", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const added = await fetch(`${API}/v1/library/items/reference`, {
    method: "POST",
    headers: { Authorization: `Bearer ${student.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "How leaves use light",
      kind: "article",
      authors: [{ given: "Lina", family: "Haddad" }],
      published_on: "2021",
      venue: "Journal of Botany",
      volume: "12",
      issue: "3",
      pages: "45-67",
    }),
  });
  expect(added.ok, await added.clone().text()).toBe(true);
  const made = await writeDocument(student, "Cited essay", ["Leaves use light"]);
  await openApp(page, student, `/writer/${made.id}`);
  await expect(editorOf(page)).toContainText("Leaves use light");
  await editorOf(page).click();
  await page.keyboard.press("ControlOrMeta+End");

  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Citation…" }).click();
  const dialog = page.getByRole("dialog", { name: "Cite a reference" });
  await dialog.getByRole("radio", { name: "How leaves use light" }).check();
  await dialog.getByRole("button", { name: "Cite", exact: true }).click();
  await expect(editorOf(page)).toContainText("(Haddad, 2021)");
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Bibliography" }).click();
  await expect(editorOf(page)).toContainText("Journal of Botany");
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Table" }).click();
  await expect(editorOf(page).getByRole("table")).toBeVisible();
  await savedAfterTyping(page);
  expect(await wcagViolations(page)).toEqual([]);

  // Kept as the document's own content, volume, issue and pages with it, and read back the same.
  await expect
    .poll(async () => JSON.stringify((await stored(student, made.id)).content))
    .toContain("How leaves use light");
  const kept = JSON.stringify((await stored(student, made.id)).content);
  expect(kept).toContain("Haddad");
  expect(kept).toContain("Journal of Botany");
  expect(kept).toMatch(/45[-–]67/u);
  expect(kept).toContain('"table"');
  await page.reload();
  await expect(editorOf(page)).toContainText("(Haddad, 2021)");
  await expect(editorOf(page)).toContainText("Journal of Botany");
});

test("a document deleted earlier is brought back from the list", async ({ page }) => {
  const student = await newStudent();
  const made = await writeDocument(student, "Lost essay", ["Kept words."]);
  const gone = await fetch(`${API}/v1/documents/${made.id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${student.accessToken}` },
  });
  expect(gone.ok).toBe(true);
  await openApp(page, student, "/writer");
  await page.getByRole("button", { name: "Recently deleted" }).click();
  await page.getByRole("button", { name: /^Bring back .*Lost essay/ }).click();
  await expect(page.getByRole("link", { name: /Lost essay/, includeHidden: true })).toBeAttached();
  expect(words(await stored(student, made.id))).toEqual(["Kept words."]);
});
