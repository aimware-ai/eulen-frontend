/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  API,
  apiGet,
  holdAnswers,
  newStudent,
  onPlan,
  providerScript,
  type Session,
} from "./backend";

/**
 * Council against the real eulen-backend, as a Chat mode (D40, 20-chat.md §21): a question asked in a
 * thread, its views forming in the thread's trail, its answer revealed and stored as the thread's
 * message, the trail kept above it on a reload; a session stopped while it runs; the old addresses; and
 * Arabic. The scripted provider answers each stage (`provider/server.mjs`, `SCRIPTED`).
 */

const script = await providerScript();

const opened: BrowserContext[] = [];

test.afterEach(async () => {
  await Promise.all(opened.splice(0).map((context) => context.close()));
});

async function openAs(browser: Browser, session: Session, path: string): Promise<Page> {
  const context = await browser.newContext();
  opened.push(context);
  const page = await context.newPage();
  await guardFirefoxAriaReflection(page, browser.browserType().name());
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
  return page;
}

/**
 * Writes to the API as `session`'s student, outside the page. Every write carries an Idempotency-Key, so
 * one sent again after the server closed an idle kept-alive connection under it is the same write.
 */
async function apiSend(session: Session, method: string, path: string, body?: unknown) {
  const init = {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, init);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    response = await fetch(`${API}${path}`, init);
  }
  expect(response.ok, await response.clone().text()).toBe(true);
  return response.status === 204 ? null : ((await response.json()) as unknown);
}

const threadSchema = z.object({
  messages: z.array(
    z.object({
      role: z.string(),
      content: z.string(),
      council_session_id: z.uuid().nullable(),
      council_question: z.string().nullable(),
    }),
  ),
});

const field = (page: Page) => page.getByRole("textbox", { name: "Message" });

/** Turns Council on in the composer and asks `question`; resolves to the thread it was asked in. */
async function askCouncil(page: Page, question: string, send = "Ask Council"): Promise<string> {
  await page.getByRole("button", { name: /^(Council|المجلس)$/u }).click();
  await field(page).fill(question);
  await page.getByRole("button", { name: send }).click();
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/u, { timeout: 30_000 });
  return page.url().split("/").at(-1) ?? "";
}

test.describe("Council", () => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack");

  test("asks in a chat, shows the views forming, reveals the answer, and keeps it on a reload", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const page = await openAs(browser, student, "/");
    const question = `Is entropy a statistical idea? ${randomUUID()}`;
    const threadId = await askCouncil(page, question);

    const trail = page.locator(".eulen-council-trail").first();
    await expect(trail.locator(".eulen-run-question")).toHaveText(question);
    const answer = "Council answer: the takes, weighed and combined.";
    await expect(page.getByText(answer)).toBeVisible({ timeout: 60_000 });
    await expect(trail.locator(".eulen-run-status")).toHaveText(/^Finished/u, { timeout: 30_000 });
    await expect(trail).toContainText("Weighed 4 views");
    // No internal names, ever (CLAUDE.md §6).
    await expect(trail).not.toContainText(/panelist|agent|model/iu);

    const stored = threadSchema.parse(await apiGet(student, `/v1/threads/${threadId}`));
    const message = stored.messages.find((each) => each.council_session_id !== null);
    expect(message?.content).toContain(answer);
    expect(message?.council_question).toBe(question);
    expect(stored.messages.some((each) => each.role === "user" && each.content === question)).toBe(
      false,
    );
    expect(await wcagViolations(page)).toEqual([]);

    // Reopened: the answer, with its session folded above it; each full view a disclosure away.
    await page.reload();
    await expect(page.getByText(answer)).toBeVisible();
    const kept = page.locator(".eulen-council-trail").first();
    await expect(kept.locator(".eulen-run-question")).toHaveText(question);
    await kept.getByRole("button", { name: "Show the views" }).click();
    await expect(kept.getByRole("listitem")).toHaveCount(4);
    // Each view's closing sentence, cut from its take by the backend, is its row's line, and its
    // review's under it (the scripted provider, `SCRIPTED`).
    await expect(kept.getByText("Entropy counts the ways a state can come about.")).toHaveCount(4);
    await kept.getByRole("button", { name: /^Read the full view.*The skeptical view/u }).click();
    await expect(kept.getByText("Council take: one way to see it.")).toBeVisible();
    // The closing line goes to the trail alone, never into the full take.
    await expect(kept.locator(".eulen-perspective-full-body")).not.toContainText("Summary:");
    await expect(
      kept.getByText("The question turns on what counts as a state.").first(),
    ).toBeVisible();
  });

  test("stops a session that is still deliberating, and says so in the thread", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const nonce = randomUUID();
    const release = await holdAnswers(nonce);
    try {
      const page = await openAs(browser, student, "/");
      await askCouncil(page, `Hold this one ${nonce}`);
      const trail = page.locator(".eulen-council-trail").first();
      await trail.getByRole("button", { name: "Cancel" }).click();
      // The worker stops before its next call; the call under way (held here) ends first.
      await expect(trail.getByRole("button", { name: "Cancelling…" })).toBeVisible();
      await release();
      await expect(trail.locator(".eulen-run-status")).toHaveText(/^Stopped/u, {
        timeout: 60_000,
      });
    } finally {
      await release();
    }
  });

  test("leads an old link to its session's thread, and Council's old address to Chat", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const thread = z
      .object({ id: z.uuid() })
      .parse(await apiSend(student, "POST", "/v1/threads", {}));
    const session = z.object({ id: z.uuid() }).parse(
      await apiSend(student, "POST", "/v1/council/sessions", {
        question: `An old link ${randomUUID()}`,
        thread_id: thread.id,
        skills: [],
      }),
    );
    const page = await openAs(browser, student, `/council/${session.id}`);
    await expect(page).toHaveURL(new RegExp(`/chat/${thread.id}$`, "u"));
    await page.goto("/council");
    await expect(page).toHaveURL(/\/$/u);
    await expect(field(page)).toBeVisible();
  });

  test("keeps Council locked in the composer on a plan without it", async ({ browser }) => {
    const student = await newStudent();
    onPlan(student, "plus");
    const page = await openAs(browser, student, "/");
    await expect(page.getByRole("link", { name: "Library" })).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Council" })).toHaveCount(
      0,
    );
    await expect(page.getByRole("button", { name: "Council, not in your plan" })).toBeVisible();
  });

  test("words the trail in Arabic, right to left", async ({ browser }) => {
    const student = await newStudent();
    onPlan(student, "max");
    await apiSend(student, "PATCH", "/v1/me/preferences", { preferred_language: "ar" });
    const page = await openAs(browser, student, "/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await askCouncil(page, `هل الإنتروبيا فكرة إحصائية؟ ${randomUUID()}`, "اسأل المجلس");
    const trail = page.locator(".eulen-council-trail").first();
    await expect(trail.locator(".eulen-run-status")).toHaveText(/^اكتمل/u, { timeout: 90_000 });
    expect(await wcagViolations(page)).toEqual([]);
  });
});
