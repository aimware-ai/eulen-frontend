/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, elapse, newStudent, onPlan, type Session } from "./backend";

/**
 * Flashcards and quizzes against a real eulen-backend (28-flashcards-architecture.md §14,
 * 29-flashcards.md): a set written by hand or made from the student's material, studied in the focused
 * layer, saved, scheduled by the backend's FSRS, retaken, reviewed across sets when due, exported and
 * deleted. Every count and verdict is checked against what the backend stores. Sets are made by the
 * backend's own generation, answered by the scripted provider (`provider/server.mjs`, `agent_task`).
 */

async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const setSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind: z.string(),
  card_count: z.number(),
  due_count: z.number(),
  new_count: z.number(),
  next_due_at: z.string().nullable(),
  source: z.object({ kind: z.string(), id: z.uuid(), thread_id: z.uuid().nullable() }).nullable(),
});
const cardSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  prompt: z.string(),
  due: z.boolean(),
  schedule: z.object({ state: z.string(), due_at: z.string().nullable() }),
});
const attemptSchema = z.object({
  id: z.uuid(),
  score: z.number(),
  total: z.number(),
  scope: z.string(),
  results: z
    .array(
      z.object({
        card_id: z.uuid(),
        correct: z.boolean(),
        confident: z.boolean().nullable(),
        self_graded: z.boolean(),
      }),
    )
    .optional(),
});

const storedSet = async (session: Session, id: string) =>
  setSchema.parse(await apiGet(session, `/v1/card-sets/${id}`));
const storedCards = async (session: Session, id: string) =>
  z.array(cardSchema).parse(await apiGet(session, `/v1/card-sets/${id}/cards`));
const storedAttempts = async (session: Session, id: string) =>
  z.array(attemptSchema).parse(await apiGet(session, `/v1/card-sets/${id}/attempts`));
const storedAttempt = async (session: Session, setId: string, id: string) =>
  attemptSchema.parse(await apiGet(session, `/v1/card-sets/${setId}/attempts/${id}`));

/** A flashcard set written through the API, as `POST /v1/card-sets` takes one. */
async function writeSet(session: Session, title: string, cards: [string, string][]) {
  const response = await fetch(`${API}/v1/card-sets`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      kind: "flashcards",
      cards: cards.map(([prompt, answer]) => ({ kind: "flashcard", prompt, answer })),
    }),
  });
  expect(response.status, await response.clone().text()).toBe(201);
  return setSchema.parse(await response.json());
}

/** Reviews every card of a set through the API, each answered right. */
async function studyAllRight(session: Session, setId: string): Promise<void> {
  const cards = await storedCards(session, setId);
  const response = await fetch(`${API}/v1/card-sets/${setId}/attempts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ results: cards.map((card) => ({ card_id: card.id, correct: true })) }),
  });
  expect(response.status, await response.clone().text()).toBe(201);
}

/** The focused study layer: the one modal dialog open while a session runs. */
const layer = (page: Page) =>
  page.getByRole("dialog").filter({ has: page.locator(".eulen-study-body") });
const setIdOf = (page: Page) => new URL(page.url()).pathname.split("/")[2] ?? "";

/** Shows the flashcard in view and grades it by key: 1 missed, 2 got it. */
async function gradeFlashcard(page: Page, knew: boolean): Promise<void> {
  const study = layer(page);
  await expect(study.getByRole("button", { name: /Show answer/ })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(study.getByRole("button", { name: /Got it/ })).toBeVisible();
  await page.keyboard.press(knew ? "Digit2" : "Digit1");
}

test("a set written by hand is studied, saved, scheduled from the answers, and its misses retaken", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await openApp(page, student, "/cards");
  await expect(page.getByRole("heading", { name: "No sets yet" })).toBeVisible();

  await page.getByRole("link", { name: "New set" }).first().click();
  await expect(page).toHaveURL(/\/cards\/new/);
  // Idle's plan writes sets but does not make them from material: said first, and writing is open.
  await expect(page.getByRole("tab", { name: "Write your own" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "From your material" }).click();
  await expect(
    page.getByRole("heading", { name: "Making sets from your material isn’t part of your plan" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Write your own" }).click();
  // Saving with nothing says what is missing, in place.
  await page.getByRole("button", { name: "Save set" }).click();
  await expect(page.getByText("Give the set a title.")).toBeVisible();
  const title = `Cell biology ${randomUUID().slice(0, 8)}`;
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  const first = page.getByRole("group", { name: "Card 1" });
  await first.getByRole("textbox", { name: "Question" }).fill("What divides a cell's nucleus?");
  await first.getByRole("textbox", { name: "Answer" }).fill("Mitosis");
  await page.getByRole("button", { name: "Add card" }).click();
  const second = page.getByRole("group", { name: "Card 2" });
  await second.getByRole("textbox", { name: "Question" }).fill("Where is ATP made?");
  await second.getByRole("textbox", { name: "Answer" }).fill("The mitochondrion");
  await page.getByRole("button", { name: "Save set" }).click();

  await expect(page).toHaveURL(/\/cards\/[0-9a-f-]{36}$/);
  const setId = setIdOf(page);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  expect(await storedSet(student, setId)).toMatchObject({
    title,
    kind: "flashcards",
    card_count: 2,
    new_count: 2,
    due_count: 0,
    source: null,
  });
  expect(await wcagViolations(page)).toEqual([]);

  // Study: one missed, one known, by keyboard. The session saves itself after the last card.
  await page.getByRole("link", { name: "Study", exact: true }).click();
  await expect(layer(page)).toBeVisible();
  await expect(layer(page).getByText("1 of 2", { exact: true })).toBeVisible();
  const order: string[] = [];
  for (const knew of [false, true]) {
    const prompt = (await layer(page).locator(".eulen-study-prompt").innerText()).trim();
    order.push(prompt);
    await gradeFlashcard(page, knew);
  }
  await expect(layer(page).getByText("Session saved")).toBeVisible();
  await expect(layer(page).getByRole("heading", { name: "1 of 2" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);

  const [attempt] = await storedAttempts(student, setId);
  expect(attempt).toMatchObject({ score: 1, total: 2, scope: "set" });
  // The backend scheduled both from the answers: the missed card comes back sooner.
  const cards = await storedCards(student, setId);
  const missed = cards.find((card) => card.prompt === order[0]);
  const known = cards.find((card) => card.prompt === order[1]);
  expect(missed?.schedule.state).not.toBe("new");
  expect(known?.schedule.state).not.toBe("new");
  expect(Date.parse(missed?.schedule.due_at ?? "")).toBeLessThan(
    Date.parse(known?.schedule.due_at ?? ""),
  );
  expect((await storedSet(student, setId)).new_count).toBe(0);

  // Retake the missed card alone: a retake of that attempt, the earlier one untouched.
  await layer(page).getByRole("link", { name: "Retake the 1 missed" }).click();
  await expect(layer(page).getByText("1 of 1", { exact: true })).toBeVisible();
  await expect(layer(page).getByText(order[0] ?? "")).toBeVisible();
  await gradeFlashcard(page, true);
  await expect(layer(page).getByRole("heading", { name: "1 of 1" })).toBeVisible();
  const attempts = await storedAttempts(student, setId);
  expect(attempts.map((each) => each.scope)).toEqual(["retake", "set"]);

  // History lists both sessions; one opens card by card.
  await layer(page).getByRole("link", { name: "Back to the set" }).click();
  await page.getByRole("tab", { name: "History" }).click();
  const sessions = page.getByRole("list", { name: "Sessions" }).getByRole("link");
  await expect(sessions).toHaveCount(2);
  await sessions.last().click();
  await expect(page).toHaveURL(new RegExp(`/cards/${setId}/attempts/${attempts[1]?.id ?? ""}$`));
  await expect(page.getByText("Missed", { exact: true })).toBeVisible();
});

test("leaving a session early saves the answered cards, as part of the set", async ({ page }) => {
  const student = await newStudent();
  const set = await writeSet(student, "Optics", [
    ["What bends light?", "A lens"],
    ["What splits white light?", "A prism"],
  ]);
  await openApp(page, student, `/cards/${set.id}/study`);
  await gradeFlashcard(page, true);
  await expect(layer(page).getByText("2 of 2", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  const ask = page.getByRole("dialog", { name: "Save the 1 card you’ve answered?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Save and leave" }).click();
  await expect(page).toHaveURL(new RegExp(`/cards/${set.id}$`));
  const [attempt] = await storedAttempts(student, set.id);
  expect(attempt).toMatchObject({ score: 1, total: 1, scope: "cards" });
  const stored = await storedSet(student, set.id);
  expect(stored).toMatchObject({ card_count: 2, new_count: 1 });
});

/** Adds a text file to the Library through its screen and waits until the backend has read it. */
async function addNotes(page: Page): Promise<string> {
  await page.goto("/library");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add files" }).first().click();
  await (
    await chooser
  ).setFiles([
    {
      name: "photosynthesis.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        `Photosynthesis turns light into chemical energy in the chloroplast and releases oxygen (${randomUUID()}).\n`,
      ),
    },
  ]);
  const row = page
    .getByRole("list", { name: "Your Library" })
    .getByRole("listitem")
    .filter({ hasText: "photosynthesis.txt" });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row.getByText("Reading")).toBeHidden({ timeout: 60_000 });
  await row.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/library\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname.split("/")[2] ?? "";
}

/** Answers the quiz card in view: the right choice as a guess, or a paraphrase overruled as right. */
async function answerQuizCard(page: Page): Promise<"choice" | "short"> {
  const study = layer(page);
  const choices = study.getByRole("radiogroup", { name: "Choices" });
  const typed = study.getByRole("textbox", { name: "Your answer" });
  // Wait for the card, whichever kind it is, before asking which.
  await expect(choices.or(typed)).toBeVisible();
  if (await choices.isVisible()) {
    await choices.getByRole("radio", { name: /Chloroplast/ }).click();
    await study.getByRole("checkbox", { name: "I’m guessing" }).click();
    await study.getByRole("button", { name: /Check/ }).click();
    await expect(study.getByText("Right", { exact: true })).toBeVisible();
    await expect(study.getByText("Right answer")).toBeVisible();
    await study.getByRole("button", { name: /Next|Finish/ }).click();
    return "choice";
  }
  await typed.fill("O2");
  await page.keyboard.press("Enter");
  await expect(study.getByText("Not quite", { exact: true })).toBeVisible();
  await expect(study.getByText("Expected")).toBeVisible();
  await study.getByRole("button", { name: "I had it right" }).click();
  await expect(study.getByText("Counted as right, by your call")).toBeVisible();
  await study.getByRole("button", { name: /Next|Finish/ }).click();
  return "short";
}

test("a quiz made from a Library item is checked by the backend, with a guess and an override kept", async ({
  page,
}) => {
  const student = await newStudent();
  // Making a set from material is one model call, which Idle's plan does not include (`permits`).
  onPlan(student, "plus");
  await openApp(page, student, "/library");
  const itemId = await addNotes(page);

  await page.getByRole("link", { name: "Make flashcards" }).click();
  await expect(page).toHaveURL(new RegExp(`/cards/new\\?.*id=${itemId}`));
  await expect(page.getByText("photosynthesis.txt").first()).toBeVisible();
  await page.getByRole("radio", { name: /Quiz/ }).click();
  await page.getByRole("button", { name: "Make set" }).click();
  // Made by the backend, the set opens where the student asked for it.
  await expect(page).toHaveURL(/\/cards\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  const setId = setIdOf(page);
  await expect(page.getByRole("heading", { name: "Photosynthesis quiz" })).toBeVisible();
  expect(await storedSet(student, setId)).toMatchObject({
    kind: "quiz",
    card_count: 2,
    source: { kind: "library_item", id: itemId },
  });
  await expect(page.getByRole("link", { name: /Made from .*photosynthesis\.txt/ })).toBeVisible();

  await page.getByRole("link", { name: "Study", exact: true }).click();
  const kinds = [await answerQuizCard(page), await answerQuizCard(page)];
  expect(kinds.toSorted()).toEqual(["choice", "short"]);
  await expect(layer(page).getByRole("heading", { name: "2 of 2" })).toBeVisible();
  await expect(
    layer(page).getByText("You marked 1 card as guesses, and got 1 of them right."),
  ).toBeVisible();

  const [summary] = await storedAttempts(student, setId);
  const attempt = await storedAttempt(student, setId, summary?.id ?? "");
  const cards = await storedCards(student, setId);
  const byKind = (kind: string) =>
    attempt.results?.find((result) => cards.find((c) => c.id === result.card_id)?.kind === kind);
  expect(byKind("multiple_choice")).toMatchObject({
    correct: true,
    confident: false,
    self_graded: false,
  });
  expect(byKind("short_answer")).toMatchObject({ correct: true, self_graded: true });

  // The words an answer rests on, found by the backend in the file, with why it is right.
  await page.goto(`/cards/${setId}`);
  await expect(page.getByText("Splitting water leaves oxygen over.")).toBeVisible();
  await expect(page.getByText("releases oxygen", { exact: true })).toBeVisible();

  // The item's page lists the set made from it.
  await page.goto(`/library/${itemId}`);
  await expect(page.getByRole("link", { name: "Photosynthesis quiz" })).toBeVisible();
});

test("cards due in several sets are reviewed together, interleaved, and saved for each set", async ({
  page,
}) => {
  const student = await newStudent();
  const biology = await writeSet(student, "Biology", [
    ["Cell powerhouse?", "Mitochondrion"],
    ["Cell division?", "Mitosis"],
  ]);
  const optics = await writeSet(student, "Optics", [
    ["What bends light?", "A lens"],
    ["What splits light?", "A prism"],
  ]);
  await studyAllRight(student, biology.id);
  await studyAllRight(student, optics.id);
  await openApp(page, student, "/cards");
  // Just reviewed: nothing due, so no due card.
  await expect(page.getByRole("link", { name: "Biology" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Review due cards" })).toHaveCount(0);

  // A month later, by the backend's schedule, every card is due.
  await elapse(student, 24 * 30);
  await page.reload();
  await expect(page.getByText("4 cards due")).toBeVisible();
  await page.getByRole("link", { name: "Review due cards" }).click();
  await expect(page.getByRole("dialog", { name: "Due cards" })).toBeVisible();
  // A review of due cards asks how much time there is today first (46-courses.md §6).
  await page
    .getByRole("dialog", { name: "Due cards" })
    .getByRole("button", { name: "No limit" })
    .click();
  const sets: string[] = [];
  for (let index = 0; index < 4; index += 1) {
    const prompt = (await layer(page).locator(".eulen-study-prompt").innerText()).trim();
    sets.push(prompt.includes("light") ? "optics" : "biology");
    await gradeFlashcard(page, true);
  }
  // Interleaved: no two cards in a row from the same set.
  expect(sets.slice(1).every((each, index) => each !== sets[index])).toBe(true);
  await expect(layer(page).getByRole("heading", { name: "4 of 4" })).toBeVisible();
  for (const set of [biology, optics]) {
    const attempts = await storedAttempts(student, set.id);
    expect(attempts[0]).toMatchObject({ scope: "cards", score: 2, total: 2 });
    expect((await storedSet(student, set.id)).due_count).toBe(0);
  }
});

test("a missed card is gone over until it is known, and a set's cards are edited one at a time", async ({
  page,
}) => {
  const student = await newStudent();
  const set = await writeSet(student, "Optics", [
    ["What bends light?", "A lens"],
    ["What splits white light?", "A prism"],
  ]);
  const [bends, splits] = await storedCards(student, set.id);
  const response = await fetch(`${API}/v1/card-sets/${set.id}/attempts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${student.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      results: [
        { card_id: bends?.id, correct: false },
        { card_id: splits?.id, correct: true },
      ],
    }),
  });
  expect(response.status, await response.clone().text()).toBe(201);

  await openApp(page, student, "/cards");
  await expect(page.getByText("1 card you last got wrong")).toBeVisible();
  await page.getByRole("link", { name: "Go over them" }).click();
  await expect(layer(page).getByText("What bends light?")).toBeVisible();
  await gradeFlashcard(page, true);
  await expect(layer(page).getByRole("heading", { name: "1 of 1" })).toBeVisible();
  const missed = z
    .object({ total: z.number() })
    .parse(await apiGet(student, "/v1/card-reviews/missed"));
  expect(missed.total).toBe(0);

  await page.goto(`/cards/${set.id}`);
  await page.getByRole("button", { name: "More for card 1" }).click();
  await page.getByRole("menuitem", { name: "Edit card" }).click();
  const edit = page.getByRole("dialog", { name: "Edit card" });
  await edit.getByRole("textbox", { name: "Answer" }).fill("A lens or a prism");
  await edit.getByRole("button", { name: "Save card" }).click();
  await expect(page.getByText("A lens or a prism")).toBeVisible();
  await page.getByRole("button", { name: "More for card 2" }).click();
  await page.getByRole("menuitem", { name: "Remove card" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove card" }).click();
  await expect(page.getByText("What splits white light?")).toHaveCount(0);
  const kept = await storedCards(student, set.id);
  expect(kept.map((card) => card.prompt)).toEqual(["What bends light?"]);
  // Editing a card's words keeps its schedule.
  expect(kept[0]?.schedule.state).not.toBe("new");
});

test("a set exports as CSV and, once confirmed, is deleted with its history", async ({ page }) => {
  const student = await newStudent();
  const set = await writeSet(student, "Export me", [["Question one", "Answer one"]]);
  await openApp(page, student, `/cards/${set.id}`);
  const menu: Locator = page.getByRole("button", { name: /^More for .*Export me/ });

  await menu.click();
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("menuitem", { name: "Export as CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);

  await menu.click();
  await page.getByRole("menuitem", { name: "Delete set" }).click();
  const confirm = page.getByRole("alertdialog", { name: /^Delete .*Export me.*\?$/ });
  await expect(confirm).toContainText("This can’t be undone.");
  await confirm.getByRole("button", { name: "Delete set" }).click();
  await expect(page).toHaveURL(/\/cards$/);
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Set deleted");
  const response = await fetch(`${API}/v1/card-sets/${set.id}`, {
    headers: { Authorization: `Bearer ${student.accessToken}` },
  });
  expect(response.status).toBe(404);
});

test("an answer in a conversation becomes a set made from it", async ({ page }) => {
  const student = await newStudent();
  onPlan(student, "plus");
  await openApp(page, student, "/");
  const composer = page.getByRole("textbox", { name: "Message" });
  await composer.fill(`Explain photosynthesis (${randomUUID()})`);
  await composer.press("Enter");
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/);
  const threadId = new URL(page.url()).pathname.split("/")[2] ?? "";
  const make = page.getByRole("button", { name: "Make flashcards from this answer" });
  await expect(make).toBeVisible({ timeout: 60_000 });
  await make.click();
  await expect(page).toHaveURL(/\/cards\/new\?.*from=message/);
  await page.getByRole("button", { name: "Make set" }).click();
  await expect(page).toHaveURL(/\/cards\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  const stored = await storedSet(student, setIdOf(page));
  expect(stored.source).toMatchObject({ kind: "message", thread_id: threadId });
  await expect(page.getByRole("link", { name: "Made from an answer" })).toHaveAttribute(
    "href",
    new RegExp(`/chat/${threadId}`),
  );
});
