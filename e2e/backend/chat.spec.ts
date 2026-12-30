/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  apiGet,
  holdAnswers,
  newStudent,
  onPlan,
  providerScript,
  type Session,
  storedThread,
  turnEnded,
} from "./backend";

/**
 * The Chat screen against a real eulen-backend (19-workspace-architecture.md §13, 20-chat.md): what a
 * student does, through the screen itself, checked against what the backend stores. The answers come
 * from the scripted provider (numbered words, 150 ms apart); files go to the stack's object storage,
 * which enforces the attachment bucket's CORS rule, and are read by the backend's own ingestion worker.
 */

const script = await providerScript();

test.skip(
  script === null,
  "needs the scripted provider of e2e/backend-stack (a real provider's answers are not known in advance)",
);

const tokens = script?.tokens ?? [];
const lastWord = (tokens.at(-1) ?? "").trim();

/** Opens the app signed in as `session`, at `path`. */
async function openApp(page: Page, session: Session, path = "/"): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const composer = (page: Page) => page.getByRole("textbox", { name: "Message" });

const threadIdOf = (page: Page) => /\/chat\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? "";

async function send(page: Page, text: string): Promise<void> {
  await composer(page).fill(text);
  await composer(page).press("Enter");
}

const threadsSchema = z.object({
  threads: z.array(
    z.object({ id: z.uuid(), title: z.string().nullable(), archived_at: z.unknown() }),
  ),
});

test("the first message makes its thread, takes its address, and streams its answer", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("New chat");
  // The new chat's opening line, which follows the time of day.
  await expect(page.locator(".eulen-chat-start").getByRole("heading", { level: 2 })).toBeVisible();

  const question = `Explain this (${randomUUID()})`;
  await send(page, question);

  // The new chat becomes its thread in place: no step Back would return to (doc 19 §3).
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/);
  const historyLength = await page.evaluate(() => window.history.length);
  const threadId = threadIdOf(page);
  // The words show at once, then the answer as it streams, then whole.
  await expect(page.getByText(question)).toBeVisible();
  await expect(page.getByText("w001", { exact: false })).toBeVisible();
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  await expect(composer(page)).toHaveValue("");

  // The rail lists it; the backend stores the message and its whole answer.
  await expect(
    page.getByRole("navigation").getByRole("link", { name: /Untitled/ }),
  ).toHaveAttribute("aria-current", "page");
  const stored = await storedThread(student, threadId);
  expect(stored.messages.map((message) => message.role)).toEqual(["user", "assistant"]);
  expect(stored.messages[0]?.content).toBe(question);
  expect(stored.messages[1]?.content.trim().split(/\s+/)).toEqual(tokens.map((t) => t.trim()));
  expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
});

test("a file is uploaded to storage, read, and sent with the message; a disguised one is refused in words", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await openApp(page, student);
  await expect(composer(page)).toBeVisible();

  const notes = Buffer.from("Photosynthesis turns light into chemical energy.\n");
  // A picture's bytes under a text file's name: the backend reads the bytes, not the name.
  const disguised = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(32),
  ]);
  // The composer's own: the new chat's ways to start carry another file input.
  await page.locator("input.eulen-attachment-input").setInputFiles([
    { name: "notes.txt", mimeType: "text/plain", buffer: notes },
    { name: "picture.txt", mimeType: "text/plain", buffer: disguised },
  ]);

  const chips = page.getByRole("list", { name: "Attachments" });
  await expect(chips).toContainText(
    "Eulen can’t read this file, or it isn’t the type its name says.",
    { timeout: 30_000 },
  );
  // Retrying cannot change what the file is: only Remove is offered.
  await expect(page.getByRole("button", { name: "Try picture.txt again" })).toHaveCount(0);
  // Sending waits until the failed file is gone, and says so.
  // Under the field, where it is drawn; the same words are also said once in the composer's status.
  await expect(page.locator(".eulen-composer-reason-text")).toHaveText(
    "To send, remove the file that couldn’t be added, or try it again.",
  );

  await page.getByRole("button", { name: "Remove picture.txt" }).click();
  await expect(page.getByText("To send, remove the file", { exact: false })).toHaveCount(0);
  // Sending waits while a file is still uploading, and says so (doc 19 §14): on a slow run notes.txt
  // can still be on its way here, so the send waits for it as a student would (CI run 47916952753).
  await expect(page.getByText("Your files are still uploading.")).toHaveCount(0, {
    timeout: 30_000,
  });

  await send(page, `Summarise my notes (${randomUUID()})`);
  await expect(page).toHaveURL(/\/chat\//);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });

  const threadId = threadIdOf(page);
  const detail = z
    .object({
      messages: z.array(
        z.object({
          role: z.string(),
          attachments: z.array(z.object({ filename: z.string(), ingest_status: z.string() })),
        }),
      ),
    })
    .parse(await apiGet(student, `/v1/threads/${threadId}`));
  expect(detail.messages[0]?.attachments).toEqual([
    { filename: "notes.txt", ingest_status: "ready" },
  ]);
  await expect(
    page.getByRole("list", { name: "Attachments" }).getByText("notes.txt"),
  ).toBeVisible();
  // A thread with a file and an answer, against WCAG 2.2 AA (CLAUDE.md §4.4).
  expect(await wcagViolations(page)).toEqual([]);
});

test("renames a thread in place, archives it with Undo, and Undo brings it back", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student);
  await send(page, `Rename me (${randomUUID()})`);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  const threadId = threadIdOf(page);

  await page
    .getByRole("banner")
    .getByRole("button", { name: /More options/ })
    .click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const title = page.getByRole("textbox", { name: "Conversation title" });
  await title.fill("Photosynthesis notes");
  await title.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Photosynthesis notes");
  await expect
    .poll(async () => threadsSchema.parse(await apiGet(student, "/v1/threads")).threads[0]?.title)
    .toBe("Photosynthesis notes");

  await page
    .getByRole("banner")
    .getByRole("button", { name: /More options/ })
    .click();
  await page.getByRole("menuitem", { name: "Archive" }).click();
  // Archiving the open thread goes to the new chat, with Undo.
  await expect(page).toHaveURL(/\/$/);
  await expect
    .poll(async () => threadsSchema.parse(await apiGet(student, "/v1/threads")).threads.length)
    .toBe(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(async () =>
      threadsSchema.parse(await apiGet(student, "/v1/threads")).threads.map((t) => t.id),
    )
    .toEqual([threadId]);
  await expect(
    page.getByRole("navigation").getByRole("link", { name: /Photosynthesis notes/ }),
  ).toBeVisible();
  // The toast says it is back, rather than still offering Undo.
  await expect(
    page.locator(".eulen-toast", { hasText: "Conversation brought back" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("deleting a message takes its answer with it, for the backend too, and Undo brings both back", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  await openApp(page, student);
  const first = `Keep this (${randomUUID()})`;
  const second = `Delete this (${randomUUID()})`;
  await send(page, first);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  await send(page, second);
  await expect(page.getByText(second)).toBeVisible();
  // Delete waits until the answer is written: the backend does not hide an exchange mid-turn.
  await expect(page.getByRole("button", { name: "Delete message and its answer" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete message and its answer" })).toHaveCount(2, {
    timeout: 30_000,
  });
  const threadId = threadIdOf(page);
  const stored = () =>
    storedThread(student, threadId).then((thread) =>
      thread.messages.map((message) => `${message.role}:${message.content.slice(0, 12)}`),
    );
  const before = await stored();
  expect(before).toHaveLength(4);
  // An ordinary answer is not a report (`MessageResponse.report` null): it offers no Export.
  await expect(page.getByRole("button", { name: "Export report" })).toHaveCount(0);

  // From the keyboard: the row holding focus goes, and focus moves to what took its place, never to
  // the page (WCAG 2.4.3).
  await page.getByRole("button", { name: "Delete message and its answer" }).nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(second)).toHaveCount(0);
  await expect(page.getByText(first)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const focused = document.activeElement;
        if (focused === null || focused === document.body) return "the page";
        if (focused.closest('[role="feed"]') !== null) return "a message";
        return focused.tagName === "TEXTAREA" ? "the composer" : focused.tagName;
      }),
    )
    .toMatch(/^(a message|the composer)$/);
  // The backend hid the exchange, the student's message and its answer, and kept the rest.
  await expect.poll(stored).toEqual(before.slice(0, 2));

  // Undo brings both back, and the toast says so rather than offering Undo again.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(stored).toEqual(before);
  await expect(page.getByText(second)).toBeVisible();
  await expect(page.locator(".eulen-toast", { hasText: "Message brought back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("a message sent while an answer runs waits its turn, and can be reworded and withdrawn", async ({
  page,
}) => {
  const student = await newStudent();
  // Idle's free session is one turn: a second needs a paid plan.
  onPlan(student, "plus");
  await openApp(page, student);
  // The first answer is held after its first words until the second message has been reworded and
  // withdrawn: left to run, it can finish first on a slow browser, and the waiting message would
  // start, leaving nothing in the queue to reword.
  const first = `First (${randomUUID()})`;
  const release = await holdAnswers(first);
  try {
    await send(page, first);
    await expect(page.getByText("w002", { exact: false })).toBeVisible({ timeout: 30_000 });
    // While it runs, Send offers when to send; After this answer is the default.
    await expect(
      page.getByRole("button", { name: "When to send: After this answer" }),
    ).toBeVisible();
    await send(page, "Second, waiting");
    const waiting = page.getByText("Second, waiting");
    await expect(waiting).toBeVisible();
    await expect(page.getByRole("button", { name: "Reword" })).toBeVisible();

    await page.getByRole("button", { name: "Reword" }).click();
    const reword = page.getByRole("textbox", { name: "Reword your waiting message" });
    await reword.fill("Second, reworded");
    await reword.press("Enter");
    const threadId = threadIdOf(page);
    await expect
      .poll(async () =>
        z
          .object({ turns: z.object({ queue: z.array(z.object({ content: z.string() })) }) })
          .parse(await apiGet(student, `/v1/threads/${threadId}`))
          .turns.queue.map((request) => request.content),
      )
      .toEqual(["Second, reworded"]);

    await page.getByRole("button", { name: "Withdraw" }).click();
    await expect
      .poll(async () => (await storedThread(student, threadId)).turns.queue.length)
      .toBe(0);
    await expect(page.getByText("Second, reworded")).toHaveCount(0);
  } finally {
    await release();
  }
});

test("a waiting message refused when its turn comes is put back in the composer, with why", async ({
  page,
}) => {
  // Idle: the free session is one turn. A second message written while that turn is answered is
  // accepted to wait behind it, and refused once the answer has used the allowance.
  const student = await newStudent();
  await openApp(page, student);
  const first = `The free one (${randomUUID()})`;
  const second = `One more, while it answers (${randomUUID()})`;
  const release = await holdAnswers(first);
  try {
    await send(page, first);
    await expect(page.getByText("w002", { exact: false })).toBeVisible({ timeout: 30_000 });
    await send(page, `Draft of it (${randomUUID()})`);
    // It waits behind the answer, shown in the conversation, and the composer is empty. The student
    // rewords it while it waits.
    await expect(page.getByRole("button", { name: "Reword" })).toBeVisible();
    await expect(composer(page)).toHaveValue("");
    await page.getByRole("button", { name: "Reword" }).click();
    const reword = page.getByRole("textbox", { name: "Reword your waiting message" });
    await reword.fill(second);
    await reword.press("Enter");
    const threadId = threadIdOf(page);
    await expect
      .poll(async () =>
        z
          .object({ turns: z.object({ queue: z.array(z.object({ content: z.string() })) }) })
          .parse(await apiGet(student, `/v1/threads/${threadId}`))
          .turns.queue.map((request) => request.content),
      )
      .toEqual([second]);
  } finally {
    await release();
  }

  // Its turn came and the backend refused it: the words, as reworded, are back where the student
  // writes, the composer says Idle's limit beside them, and nothing of it waits or was stored.
  await expect(composer(page)).toHaveValue(second, { timeout: 30_000 });
  await expect(page.locator(".eulen-composer-reason")).toBeVisible();
  await expect(page.getByRole("button", { name: "See plans" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reword" })).toHaveCount(0);
  const stored = await storedThread(student, threadIdOf(page));
  expect(stored.messages).toHaveLength(2);
  expect(stored.turns.queue).toHaveLength(0);

  // As a draft, they are still there after the page is loaded again.
  await page.reload();
  await expect(composer(page)).toHaveValue(second);
});

/** The backend's ids of the sends this tab remembers as waiting (`sessionStorage`, with its drafts). */
async function rememberedWaiting(page: Page): Promise<string[]> {
  const stored = await page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith("eulen.drafts."))
      .map((key) => sessionStorage.getItem(key) ?? ""),
  );
  const kept = z.object({ state: z.object({ waiting: z.record(z.string(), z.unknown()) }) });
  return stored.flatMap((value) => Object.keys(kept.parse(JSON.parse(value)).state.waiting));
}

test("a waiting message refused after the page was loaded again is still put back, with why", async ({
  page,
}) => {
  // As above, but the page is loaded again while the message waits: nothing in the page follows it
  // any more, so what became of it is read from its record once the thread stops listing it.
  const student = await newStudent();
  await openApp(page, student);
  const first = `The free one (${randomUUID()})`;
  const second = `Reworded after the reload (${randomUUID()})`;
  const release = await holdAnswers(first);
  try {
    await send(page, first);
    await expect(page.getByText("w002", { exact: false })).toBeVisible({ timeout: 30_000 });
    await send(page, `Draft of it (${randomUUID()})`);
    await expect(page.getByRole("button", { name: "Reword" })).toBeVisible();
    await expect(composer(page)).toHaveValue("");
    // The tab remembers it once the backend has named it on the message's own stream.
    await expect.poll(() => rememberedWaiting(page)).toHaveLength(1);

    await page.reload();
    // It still waits, and is reworded now: the words that come back are the record's, not the ones
    // the tab kept when it was sent.
    await expect(page.getByRole("button", { name: "Reword" })).toBeVisible({ timeout: 30_000 });
    await expect(composer(page)).toHaveValue("");
    await page.getByRole("button", { name: "Reword" }).click();
    const reword = page.getByRole("textbox", { name: "Reword your waiting message" });
    await reword.fill(second);
    await reword.press("Enter");
    const threadId = threadIdOf(page);
    await expect
      .poll(async () =>
        z
          .object({ turns: z.object({ queue: z.array(z.object({ content: z.string() })) }) })
          .parse(await apiGet(student, `/v1/threads/${threadId}`))
          .turns.queue.map((request) => request.content),
      )
      .toEqual([second]);
  } finally {
    await release();
  }

  // The words are the record's. The limit beside them is the allowance's own, read again: a limit is
  // not said from a record read some time after the refusal.
  await expect(composer(page)).toHaveValue(second, { timeout: 30_000 });
  await expect(page.locator(".eulen-composer-reason")).toBeVisible();
  await expect(page.getByRole("button", { name: "See plans" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reword" })).toHaveCount(0);
  const stored = await storedThread(student, threadIdOf(page));
  expect(stored.messages).toHaveLength(2);
  expect(stored.turns.queue).toHaveLength(0);

  // Put back once: the tab remembers nothing of it any more, so the page loaded again has nothing to
  // read and the words are there as they were.
  expect(await rememberedWaiting(page)).toHaveLength(0);
  await page.reload();
  await expect(page.getByText(first).first()).toBeVisible({ timeout: 30_000 });
  await expect(composer(page)).toHaveValue(second);
});

test("an edit makes a new version, and the older one can be read and continued", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  await openApp(page, student);
  await send(page, "Original question");
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  const threadId = threadIdOf(page);

  await page.getByRole("button", { name: "Edit message" }).click();
  const editor = page.getByRole("textbox", { name: "Edit your message" });
  await editor.fill("Edited question");
  await editor.press("Enter");
  await expect(page.getByText("Edited question")).toBeVisible();
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("group", { name: "Version 2 of 2" })).toBeVisible({
    timeout: 30_000,
  });

  // The older version, for this reader only, at its own address (W5).
  await page.getByRole("button", { name: "Previous version" }).click();
  await expect(page).toHaveURL(/\?branch=[0-9a-f-]{36}/);
  await expect(page.getByText("Original question")).toBeVisible();
  await expect(page.getByRole("group", { name: "Version 1 of 2" })).toBeVisible();
  // What everyone else reads is unchanged: the backend's present is still the edit.
  expect((await storedThread(student, threadId)).messages[0]?.content).toBe("Edited question");

  // Sending here continues the branch shown, which becomes the thread's present for everyone.
  await send(page, "Continuing the original");
  await expect(page.getByText("Continuing the original")).toBeVisible();
  await expect
    .poll(async () =>
      (await storedThread(student, threadId)).messages.map((m) => m.content).slice(0, 1),
    )
    .toEqual(["Original question"]);
  await expect
    .poll(async () => (await storedThread(student, threadId)).messages.at(2)?.content)
    .toBe("Continuing the original");
});

test("a refused message comes back to the composer, with why", async ({ page }) => {
  // Idle: the free session is one turn, so the second is refused before it is accepted.
  const student = await newStudent();
  await openApp(page, student);
  await send(page, "The free one");
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  await turnEnded(student, threadIdOf(page));

  await send(page, "One more, please");
  // The words are back where the student typed them, and the refusal is said beside them.
  await expect(composer(page)).toHaveValue("One more, please", { timeout: 30_000 });
  await expect(page.locator(".eulen-banner, .eulen-composer-reason").first()).toBeVisible();
  const threadId = threadIdOf(page);
  expect((await storedThread(student, threadId)).messages).toHaveLength(2);
});

test("answering again while an older version is shown goes to the new version once it is written", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  await openApp(page, student);
  await send(page, `Answer me twice (${randomUUID()})`);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "Answer again" }).click();
  await expect(page.getByRole("group", { name: "Version 2 of 2" })).toBeVisible({
    timeout: 45_000,
  });
  await page.getByRole("button", { name: "Previous version" }).click();
  await expect(page).toHaveURL(/\?branch=/);
  await expect(page.getByRole("group", { name: "Version 1 of 2" })).toBeVisible();

  await page.getByRole("button", { name: "Answer again" }).click();
  // The third version is the thread's present, which the version shown does not hold: the screen
  // goes there once it is written.
  await expect(page).not.toHaveURL(/\?branch=/, { timeout: 45_000 });
  await expect(page.getByRole("group", { name: "Version 3 of 3" })).toBeVisible({
    timeout: 30_000,
  });
});

test("pressing Send twice on a new chat makes one thread and sends once", async ({ page }) => {
  const student = await newStudent();
  await openApp(page, student);
  await composer(page).fill(`Only once (${randomUUID()})`);
  await composer(page).press("Enter");
  await composer(page).press("Enter");
  await expect(page).toHaveURL(/\/chat\//);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  const threads = threadsSchema.parse(await apiGet(student, "/v1/threads")).threads;
  expect(threads).toHaveLength(1);
  expect((await storedThread(student, threadIdOf(page))).messages).toHaveLength(2);
});

const feedbackSchema = z.object({
  messages: z.array(
    z.object({
      role: z.string(),
      feedback: z.object({ rating: z.string(), reasons: z.array(z.string()) }).nullable(),
    }),
  ),
});

test("an answer marked Not helpful as unsafe or harmful is stored with that reason", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student);
  await send(page, `Is this safe? (${randomUUID()})`);
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/);
  const threadId = threadIdOf(page);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });

  // The founders' decision of 2026-12-14 (12-design-system.md D37): a sixth reason, offered last.
  await page.getByRole("button", { name: "Not helpful" }).click();
  const reasons = page.getByRole("group", { name: "What went wrong?" });
  await expect(reasons.getByRole("button")).toHaveText([
    "Incorrect",
    "Not what I asked",
    "Hard to follow",
    "Sources don’t back it up",
    "Too long",
    "Unsafe or harmful",
  ]);
  await reasons.getByRole("button", { name: "Unsafe or harmful" }).click();
  // The form's own Send, not the composer's.
  await page.locator("form", { has: reasons }).getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thanks for telling us.")).toBeVisible();

  await expect
    .poll(async () => {
      const thread = feedbackSchema.parse(await apiGet(student, `/v1/threads/${threadId}`));
      return thread.messages.find((message) => message.role === "assistant")?.feedback ?? null;
    })
    .toEqual({ rating: "not_helpful", reasons: ["unsafe"] });
});
