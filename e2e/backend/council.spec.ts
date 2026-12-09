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
 * Council against the real eulen-backend (30-council-and-tasks.md §5): a question asked and deliberated
 * to its answer, a session stopped while it runs, a conversation sent with a question, and a plan
 * without Council. The scripted provider answers each stage (`provider/server.mjs`, `SCRIPTED`).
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

const sessionSchema = z.object({
  id: z.uuid(),
  status: z.string(),
  takes: z.array(z.object({ stage: z.string() })),
});

test.describe("Council", () => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack");

  test("asks a question and shows the deliberation to its answer, from the rail", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const page = await openAs(browser, student, "/");
    await page.getByRole("link", { name: "Council" }).click();
    await expect(page).toHaveURL(/\/council$/u);
    const question = `Is entropy a statistical idea? ${randomUUID()}`;
    await page.getByRole("textbox", { name: "Ask Council" }).fill(question);
    await page.getByRole("button", { name: "Send" }).click();

    await expect(page).toHaveURL(/\/council\/[0-9a-f-]{36}$/u);
    const id = page.url().split("/").at(-1) ?? "";
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
    await expect(page.getByText("Council answer: the takes, weighed and combined.")).toBeVisible({
      timeout: 60_000,
    });
    const takes = page.getByRole("tablist", { name: "Takes" });
    await expect(takes.getByRole("tab")).toHaveText([
      "Precise",
      "Lateral",
      "Practical",
      "Skeptical",
    ]);
    await takes.getByRole("tab", { name: "Skeptical" }).click();
    await expect(page.getByRole("heading", { name: "Take 4: Skeptical" })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Reviews" }).getByRole("tab")).toHaveCount(4);

    const stored = sessionSchema.parse(await apiGet(student, `/v1/council/sessions/${id}`));
    expect(stored.status).toBe("completed");
    expect(stored.takes.filter((take) => take.stage === "synthesis")).toHaveLength(1);
    expect(await wcagViolations(page)).toEqual([]);

    // Back on Council, the session is the newest of the past ones.
    await page.getByRole("link", { name: "Ask another question" }).click();
    const past = page.getByRole("list", { name: "Your Council sessions" });
    await expect(past.getByRole("link").first()).toContainText(question);
  });

  test("stops a session that is still deliberating, once its call under way has ended", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const nonce = randomUUID();
    const release = await holdAnswers(nonce);
    try {
      const page = await openAs(browser, student, "/council");
      await page.getByRole("textbox", { name: "Ask Council" }).fill(`Hold this one ${nonce}`);
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page).toHaveURL(/\/council\/[0-9a-f-]{36}$/u);
      await page.getByRole("button", { name: "Cancel" }).click();
      // The worker stops before its next call; the call under way (held here) ends first.
      await expect(page.getByRole("button", { name: "Cancelling…" })).toBeVisible();
      await release();
      await expect(page.getByText("This session stopped before its answer.")).toBeVisible({
        timeout: 60_000,
      });
    } finally {
      await release();
    }
  });

  test("sends a conversation with the question, from the thread's menu", async ({ browser }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const thread = z
      .object({ id: z.uuid() })
      .parse(await apiSend(student, "POST", "/v1/threads", {}));
    const page = await openAs(browser, student, `/chat/${thread.id}`);
    await page
      .getByRole("button", { name: /^More options for/u })
      .first()
      .click();
    await page.getByRole("menuitem", { name: "Ask Council about this" }).click();
    await expect(page).toHaveURL(new RegExp(`/council\\?thread=${thread.id}$`, "u"));
    const chips = page.getByRole("group", { name: "Sent with your question" });
    await expect(chips).toContainText("About:");
    await page
      .getByRole("textbox", { name: "Ask Council" })
      .fill(`What did we decide? ${randomUUID()}`);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page).toHaveURL(/\/council\/[0-9a-f-]{36}$/u);
  });

  test("is absent from the rail on a plan without it, and says so at its address", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "plus");
    const page = await openAs(browser, student, "/");
    await expect(page.getByRole("link", { name: "Library" })).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Council" })).toHaveCount(
      0,
    );
    await page.goto("/council");
    await expect(page.getByRole("heading", { name: "Council isn’t in your plan" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
  });

  test("words the page in Arabic, right to left", async ({ browser }) => {
    const student = await newStudent();
    onPlan(student, "max");
    await apiSend(student, "PATCH", "/v1/me/preferences", { preferred_language: "ar" });
    const page = await openAs(browser, student, "/council");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { name: "اسأل المجلس" })).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);
  });
});
