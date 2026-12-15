/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { apiGet, newStudent, onPlan, providerScript, type Session } from "./backend";

/**
 * Sending with Deep research or Council from the chat's composer, against the real eulen-backend
 * (`20-chat.md` §19, §21): each is turned on before or after the question is written, and Send does what
 * its name says. The scripted provider answers Council's stages (`provider/server.mjs`, `SCRIPTED`).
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

const field = (page: Page) => page.getByRole("textbox", { name: "Message" });

test.describe("sending with a capability", () => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack");

  test("Council turned on before the question: Send asks Council, and the student stays in the thread", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const page = await openAs(browser, student, "/");
    const council = page.getByRole("button", { name: "Council", exact: true });
    await council.click();
    await expect(council).toHaveAttribute("aria-pressed", "true");
    // Nothing is asked until the message goes.
    await expect(page).toHaveURL(/\/$/u);
    const question = `Is entropy a statistical idea? ${randomUUID()}`;
    await field(page).fill(question);
    expect(await wcagViolations(page)).toEqual([]);
    await page.getByRole("button", { name: "Ask Council" }).click();

    // The new chat becomes its thread, where the session belongs (D40).
    await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/u, { timeout: 30_000 });
    const threadId = page.url().split("/").at(-1) ?? "";
    const trail = page.locator(".eulen-council-trail").first();
    await expect(trail.locator(".eulen-run-question")).toHaveText(question);
    // The session is the thread's: listed while it works, then named by its answer. The list never
    // carries its question, which is the student's alone (eulen-backend #198): its own read names it.
    const threadSchema = z.object({
      council_sessions: z.array(z.object({ id: z.uuid() })),
      messages: z.array(z.object({ council_session_id: z.uuid().nullable() })),
    });
    let sessionId: string | undefined;
    await expect
      .poll(
        async () => {
          const thread = threadSchema.parse(await apiGet(student, `/v1/threads/${threadId}`));
          sessionId =
            thread.council_sessions[0]?.id ??
            thread.messages.find((each) => each.council_session_id !== null)?.council_session_id ??
            undefined;
          return sessionId;
        },
        { timeout: 30_000 },
      )
      .toBeDefined();
    const own = z
      .object({ question: z.string(), thread_id: z.uuid() })
      .parse(await apiGet(student, `/v1/council/sessions/${sessionId ?? ""}`));
    expect(own).toEqual({ question, thread_id: threadId });

    // The question has left the composer and Council is off for the next message.
    await expect(field(page)).toHaveValue("");
    await expect(page.getByRole("button", { name: "Council", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  test("files stay for the next message, and the composer says so, while a capability is on", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const page = await openAs(browser, student, "/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Attach files" }).click();
    await (
      await chooser
    ).setFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Gradients.\n") });
    const note =
      "Council doesn’t read attached files or chosen sources. They stay here for your next message.";
    await page.getByRole("button", { name: "Council", exact: true }).click();
    // Shown under the field, describing Send, and said once politely.
    await expect(page.locator(".eulen-composer-reason-text")).toHaveText(note);
    await expect(page.getByRole("button", { name: "Ask Council" })).toHaveAccessibleDescription(
      note,
    );
    await expect(page.getByRole("status").filter({ hasText: note })).toBeAttached();
    await page.getByRole("button", { name: "Council", exact: true }).click();
    await expect(page.locator(".eulen-composer-reason-text")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: note })).toHaveCount(0);
  });
});
