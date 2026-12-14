/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { apiGet, newStudent, onPlan, providerScript, type Session } from "./backend";

/**
 * Sending with Deep research or Council from the chat's composer, against the real eulen-backend
 * (`20-chat.md` §19): each is turned on before or after the question is written, and Send does what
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

  test("Council turned on before the question: Send asks Council, and its session opens", async ({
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

    await expect(page).toHaveURL(/\/council\/[0-9a-f-]{36}$/u, { timeout: 30_000 });
    const id = page.url().split("/").at(-1) ?? "";
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
    const stored = z
      .object({ question: z.string() })
      .parse(await apiGet(student, `/v1/council/sessions/${id}`));
    expect(stored.question).toBe(question);

    // Back in Chat, the question has left the composer and Council is off.
    await page.getByRole("link", { name: "New chat" }).click();
    await expect(field(page)).toHaveValue("");
    await expect(page.getByRole("button", { name: "Council", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  test("Deep research turned on after the question: Send asks first, naming the cost, then the run starts in its thread", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    const page = await openAs(browser, student, "/");
    const question = `How do membranes keep their gradient? ${randomUUID()}`;
    await field(page).fill(question);
    const research = page.getByRole("button", { name: "Deep research", exact: true });
    await research.click();
    await expect(research).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Start deep research" })).toBeVisible();

    await field(page).press("Enter");
    const dialog = page.getByRole("dialog", { name: "Start deep research?" });
    await expect(dialog).toContainText("It uses your deep research allowance for this window.");
    await dialog.getByRole("button", { name: "Start" }).click();

    await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/u, { timeout: 30_000 });
    await expect(field(page)).toHaveValue("");
    await expect(page.getByRole("button", { name: "Deep research", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // The run's card in the thread, with the question it was started on, however the run then ends.
    await expect(page.locator(".eulen-run-question").filter({ hasText: question })).toBeVisible();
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
