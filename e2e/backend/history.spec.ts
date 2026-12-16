/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  API,
  apiGet,
  newStudent,
  onPlan,
  providerScript,
  routeTurns,
  type Session,
} from "./backend";

/**
 * Finding a conversation again, the memory an answer used, and the studies nudge (20-chat.md §15–§17),
 * against a real eulen-backend: what a student does through the screen, checked against what the backend
 * stores. Answers come from the scripted provider; its router is told, per test, when a turn is about a
 * course or worth deeper research (`routeTurns`).
 */

const script = await providerScript();

test.skip(
  script === null,
  "needs the scripted provider of e2e/backend-stack (a real provider's answers are not known in advance)",
);

const lastWord = (script?.tokens.at(-1) ?? "").trim();

async function openApp(page: Page, session: Session, path = "/"): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

async function apiSend(session: Session, method: string, path: string, body?: unknown) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  expect(response.ok, await response.clone().text()).toBe(true);
  return response.status === 204 ? null : ((await response.json()) as unknown);
}

const composer = (page: Page) => page.getByRole("textbox", { name: "Message" });
const threadIdOf = (page: Page) => /\/chat\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? "";

/** Sends a message from a new chat and waits for its whole answer; returns the thread's id. */
async function converse(page: Page, text: string): Promise<string> {
  await page.getByRole("navigation").getByRole("link", { name: "New chat" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("New chat");
  await composer(page).fill(text);
  await composer(page).press("Enter");
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}/);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  return threadIdOf(page);
}

const threadsSchema = z.object({
  threads: z.array(z.object({ id: z.uuid(), archived_at: z.string().nullable() })),
});

test("search finds a conversation by what was said in it, Arabic spellings folded, and opens at the message", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  onPlan(student, "plus");
  await openApp(page, student);
  await page.getByRole("button", { name: "Skip for now" }).click();

  const nonce = randomUUID().slice(0, 8);
  const krebs = await converse(page, `How does the Krebs cycle release energy? ${nonce}`);
  await converse(page, `ما أهميةُ الإحصاءِ في البحث؟ ${nonce}`);

  await page.getByRole("navigation").getByRole("link", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Search conversations");
  const field = page.getByRole("searchbox", { name: "Search conversations" });
  await expect(field).toBeFocused();
  await expect(page.getByRole("heading", { name: "Find a conversation" })).toBeVisible();

  // Typed without the vowel marks or the hamza: still found, and marked where it is written.
  await field.fill(`الاحصاء ${nonce}`);
  await expect(page).toHaveURL(/\?q=/);
  const results = page.getByRole("list", { name: "Conversations found" });
  await expect(results.getByRole("listitem")).toHaveCount(1);
  await expect(results.locator("mark").first()).toHaveText("الإحصاءِ");

  await field.fill(`krebs ENERGY ${nonce}`);
  await expect(results.getByRole("listitem")).toHaveCount(1);
  await expect(results.locator("mark")).toHaveText(["Krebs", "energy", nonce]);
  await expect(page.getByRole("status").filter({ hasText: "1 conversation matches" })).toHaveCount(
    1,
  );
  // A conversation with WCAG 2.2 AA (CLAUDE.md §4.4).
  expect(await wcagViolations(page)).toEqual([]);

  await results.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/chat/${krebs}\\?branch=.+&at=`));
  // The message that matched is where the conversation opens, and holds focus.
  await expect(
    page.getByRole("article").filter({ hasText: "How does the Krebs cycle" }),
  ).toBeFocused();

  // Nothing matches: said, with what to try.
  await page.getByRole("navigation").getByRole("link", { name: "Search" }).click();
  await page.getByRole("searchbox", { name: "Search conversations" }).fill(`zygote ${nonce}`);
  await expect(page.getByRole("heading", { name: "No conversations match" })).toBeVisible();
});

test("an archived conversation is found, opened with its banner, and brought back", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student);
  await page.getByRole("button", { name: "Skip for now" }).click();
  const nonce = randomUUID().slice(0, 8);
  const threadId = await converse(page, `Archive me ${nonce}`);

  await page
    .getByRole("banner")
    .getByRole("button", { name: /More options/ })
    .click();
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect
    .poll(async () => threadsSchema.parse(await apiGet(student, "/v1/threads")).threads.length)
    .toBe(0);

  await page.getByRole("navigation").getByRole("link", { name: "Search" }).click();
  await page.getByRole("link", { name: "Archived conversations" }).click();
  await expect(page).toHaveURL(/\/archived$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Archived conversations");
  const list = page.getByRole("list", { name: "Archived conversations" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  expect(await wcagViolations(page)).toEqual([]);

  // Opened as it is, it says it is archived, and offers to bring it back.
  await list.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/chat/${threadId}$`));
  await expect(
    page.getByText("This conversation is archived, so it isn’t in your list."),
  ).toBeVisible();
  await page.goBack();

  // Search reaches it too, marked as archived.
  await page.getByRole("navigation").getByRole("link", { name: "Search" }).click();
  await page.getByRole("searchbox", { name: "Search conversations" }).fill(nonce);
  await expect(
    page.getByRole("list", { name: "Conversations found" }).getByText("Archived", { exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Archived conversations" }).click();
  await page.getByRole("button", { name: /^Bring back/ }).click();
  await expect(
    page.locator(".eulen-toast", { hasText: "Conversation brought back" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing archived" })).toBeVisible();
  await expect
    .poll(async () =>
      threadsSchema.parse(await apiGet(student, "/v1/threads")).threads.map((each) => each.id),
    )
    .toEqual([threadId]);
  await expect(page.getByRole("navigation").getByRole("link", { name: /Untitled/ })).toBeVisible();
});

test("an answer names the memory its question touched, as the panel holds it, with a way to manage it", async ({
  page,
}) => {
  const student = await newStudent();
  const nonce = randomUUID().slice(0, 8);
  const fact = `I am studying organic chemistry ${nonce}`;
  const memory = z
    .object({ id: z.uuid() })
    .parse(await apiSend(student, "POST", "/v1/memories", { content: fact }));
  await apiSend(student, "POST", "/v1/memories", { content: "I prefer worked examples" });
  await openApp(page, student);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await converse(page, `Explain chemistry reaction rates ${nonce}`);

  const used = page.getByRole("button", { name: "Used 1 memory" });
  await expect(used).toBeVisible();
  await used.click();
  await expect(page.getByRole("listitem").filter({ hasText: fact })).toBeVisible();
  await expect(page.getByText("I prefer worked examples")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Manage memory" })).toHaveAttribute(
    "href",
    "/settings#memory",
  );
  expect(await wcagViolations(page)).toEqual([]);

  // Deleted from the panel, it is no longer named.
  await apiSend(student, "DELETE", `/v1/memories/${memory.id}`);
  await page.reload();
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Used \d+ memor/ })).toHaveCount(0);
});

test("the studies nudge: offered on the new chat, skipped, then once under a course question, saved in place", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student);
  const offer = page.getByText("Tell me what you’re studying and I’ll get sharper about it.");
  await expect(offer).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(offer).toHaveCount(0);
  await expect(composer(page)).toBeFocused();
  // Skipped on this device: not offered again on the new chat.
  await page.reload();
  // The new chat's opening line, which follows the time of day.
  await expect(page.locator(".eulen-chat-start").getByRole("heading", { level: 2 })).toBeVisible();
  await expect(offer).toHaveCount(0);

  // A question about a course Eulen cannot place: the one second chance, under the answer.
  const nonce = randomUUID().slice(0, 8);
  await routeTurns(nonce, { is_course_specific: true });
  await composer(page).fill(`What will my CHEM 201 midterm cover? ${nonce}`);
  await composer(page).press("Enter");
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  await expect(offer).toBeVisible();

  await page.getByRole("button", { name: "Add it" }).click();
  const university = page.getByRole("textbox", { name: "University" });
  await expect(university).toBeFocused();
  await university.fill(`Test University ${nonce}`);
  await page.getByRole("textbox", { name: "Major" }).fill("Chemistry");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  // The other steps are optional: leaving keeps what the first one saved.
  await page.getByRole("button", { name: "Not now" }).click();
  // Saved in place: Eulen's own words where the backend sent them, else the plain confirmation.
  const studies = page.getByRole("region", { name: "Your studies" });
  await expect(studies.getByRole("status")).toBeVisible();
  await expect(studies.getByRole("button")).toHaveCount(0);
  await expect
    .poll(async () => {
      const me = z
        .object({
          university: z.object({ name: z.string() }).nullable(),
          major: z.object({ name: z.string() }).nullable(),
        })
        .parse(await apiGet(student, "/v1/me"));
      return [me.university?.name, me.major?.name];
    })
    .toEqual([`Test University ${nonce}`, "Chemistry"]);
});

test("deep research suggested stays under its answer after the answer is written", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  await openApp(page, student);
  await page.getByRole("button", { name: "Skip for now" }).click();
  const nonce = randomUUID().slice(0, 8);
  await routeTurns(nonce, { deep_research_score: 0.95 });
  await converse(page, `Compare every published model of protein folding ${nonce}`);
  const goDeeper = page.getByRole("button", { name: "Go deeper" });
  await expect(goDeeper).toBeVisible();
  // Read again from the backend once the turn handed over to the thread, it is still there.
  await page.waitForTimeout(2_000);
  await expect(goDeeper).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(goDeeper).toHaveCount(0);
});

test("finding conversations in Arabic, right to left", async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await apiSend(student, "PATCH", "/v1/me/preferences", { preferred_language: "ar" });
  await openApp(page, student, "/search");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("البحث في المحادثات");
  await expect(page.getByRole("heading", { name: "اعثر على محادثة" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("link", { name: "المحادثات المؤرشفة" }).click();
  await expect(page.getByRole("heading", { name: "لا شيء مؤرشف" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
});
