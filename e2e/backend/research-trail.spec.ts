/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { apiGet, holdAnswers, newStudent, onPlan, researchScript, type Session } from "./backend";

/**
 * Deep research's activity trail against the real eulen-backend (`20-chat.md` §20; eulen-backend
 * #195): the run's work appears grouped by part as it happens, is restored after a reload and goes on
 * live, can be cancelled, and its report is revealed in the thread and then stored there. The scripted
 * provider carries the run (`provider/server.mjs`, `RESEARCH`), and holds it after its first round's
 * searches while the question holds a held match, so a test acts mid-run however slow the browser.
 * No material is given, so the run reads no source: the stack's academic sources are off
 * (`compose.yaml`), and its own-uploads search finds nothing.
 */

const research = await researchScript();

const opened: BrowserContext[] = [];
const releases: (() => Promise<void>)[] = [];

test.afterEach(async () => {
  // A held call blocks its run for up to the provider timeout: always released.
  await Promise.all(releases.splice(0).map((release) => release()));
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

/** Starts a run on `question` from the composer, through its confirmation; resolves in its thread. */
async function startResearch(page: Page, question: string): Promise<string> {
  await field(page).fill(question);
  await page.getByRole("button", { name: "Deep research", exact: true }).click();
  await field(page).press("Enter");
  await page
    .getByRole("dialog", { name: "Start deep research?" })
    .getByRole("button", { name: "Start" })
    .click();
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/u, { timeout: 30_000 });
  return page.url().split("/").at(-1) ?? "";
}

/** The trail's card for the run on `question`. */
const trailOf = (page: Page, question: string) =>
  page.locator(".eulen-trail").filter({ has: page.getByText(question, { exact: true }) });

/** The status line's words at rest (the text morph keeps a plain copy beside the drawn words). */
const said = (words: string) => new RegExp(`^${words}`, "u");

const runsSchema = z.object({
  research_runs: z.array(z.object({ id: z.uuid(), status: z.string() })),
});
const messagesSchema = z.object({
  messages: z.array(
    z.object({
      id: z.uuid(),
      role: z.string(),
      content: z.string(),
      research_run_id: z.uuid().nullable().optional(),
    }),
  ),
});

test.describe("deep research's trail", () => {
  test.skip(research === null, "needs the scripted provider of e2e/backend-stack");
  // A run is six short rounds and a report in the stack.
  test.setTimeout(240_000);

  test("shows the run's work by part, restores it after a reload, then reveals and stores its report", async ({
    browser,
  }) => {
    if (research === null) return;
    const student = await newStudent();
    onPlan(student, "max");
    // Short, so the question stays one line in the run's heading.
    const nonce = randomUUID().slice(0, 8);
    releases.push(await holdAnswers(nonce));
    const question = `How does photosynthesis store energy? ${nonce}`;
    const page = await openAs(browser, student, "/");
    const threadId = await startResearch(page, question);

    const card = trailOf(page, question);
    const status = card.locator(".eulen-run-status");
    await expect(status).toHaveText(said("Looking into 2 questions"), { timeout: 60_000 });
    const rows = card.locator(".eulen-trail-row");
    await expect(rows).toHaveCount(2);
    const [firstPart = "", secondPart = ""] = research.angles;
    const [firstQuery = "", secondQuery = ""] = research.queries;
    // Held after each task's search: both parts are searching, each on its own line.
    await expect(rows.nth(0)).toContainText(firstPart);
    await expect(rows.nth(1)).toContainText(secondPart);
    await expect(rows.nth(0)).toContainText(`Searching for “${firstQuery}”`, { timeout: 30_000 });
    await expect(rows.nth(1)).toContainText(`Searching for “${secondQuery}”`, { timeout: 30_000 });
    await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);

    // Reopened mid-run: the same steps, read back, and followed live from there.
    await page.reload();
    const again = trailOf(page, question);
    await expect(again.locator(".eulen-trail-row")).toHaveCount(2, { timeout: 30_000 });
    await expect(again.locator(".eulen-trail-row").nth(0)).toContainText(
      `Searching for “${firstQuery}”`,
    );

    await releases.pop()?.();
    // Each part's look ends with nothing a source supports: the trail's own words, never an error.
    await expect(again.locator(".eulen-run-status")).toHaveText(said("Finished"), {
      timeout: 180_000,
    });
    await expect(again.getByText("Looked into 2 questions, no sources read.")).toBeVisible();

    // The report is revealed in place, then the stored message holds exactly it.
    const reportEnd = research.report.trim().split(/\s+/u).slice(-4).join(" ");
    const answer = page.locator(".eulen-answer").filter({ hasText: reportEnd });
    await expect(answer).toHaveCount(1, { timeout: 30_000 });
    await expect(answer).not.toHaveAttribute("aria-busy", "true", { timeout: 15_000 });
    const stored = messagesSchema.parse(await apiGet(student, `/v1/threads/${threadId}`));
    const report = stored.messages.find(
      (message) => message.role === "assistant" && message.content === research.report,
    );
    expect(report).toBeDefined();
    expect(
      runsSchema.parse(await apiGet(student, `/v1/threads/${threadId}`)).research_runs,
    ).toEqual([]);

    // Reopened after it finished: the run, folded, above its report, for its student.
    if (report?.research_run_id !== undefined && report.research_run_id !== null) {
      // Slow the run's reads, so the report is drawn before its run is.
      await page.route(/\/v1\/deep-research\/[0-9a-f-]{36}(\/trail)?$/u, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
        await route.continue();
      });
      await page.reload();
      const storedReport = page.locator(".eulen-answer").filter({ hasText: reportEnd });
      await expect(storedReport).toHaveCount(1, { timeout: 30_000 });
      // Its run's place is kept, busy, from the first frame.
      await expect(page.locator(".eulen-run-placeholder[aria-busy='true']")).toHaveCount(1);
      const before = await storedReport.boundingBox();
      const folded = trailOf(page, question);
      await expect(folded.locator(".eulen-run-status")).toHaveText(said("Finished"), {
        timeout: 30_000,
      });
      // The run arrived without moving the report.
      const after = await storedReport.boundingBox();
      expect(before && after && Math.abs(after.y - before.y)).toBeLessThan(1);
      await page.unroute(/\/v1\/deep-research\/[0-9a-f-]{36}(\/trail)?$/u);
      await expect(folded.getByText("Looked into 2 questions, no sources read.")).toBeVisible();
      await folded.getByRole("button", { name: "Show the research steps" }).click();
      await expect(folded.locator(".eulen-trail-row")).toHaveCount(3);
      await expect(page.locator(".eulen-answer").filter({ hasText: reportEnd })).toHaveCount(1);
    } else {
      throw new Error("The report does not name its run to its student (eulen-backend #196)");
    }
  });

  test("cancels a run mid-way: it ends stopped, keeping its steps, with no report", async ({
    browser,
  }) => {
    if (research === null) return;
    const student = await newStudent();
    onPlan(student, "max");
    // Short, so the question stays one line in the run's heading.
    const nonce = randomUUID().slice(0, 8);
    releases.push(await holdAnswers(nonce));
    const question = `Why do leaves change colour? ${nonce}`;
    const page = await openAs(browser, student, "/");
    const threadId = await startResearch(page, question);

    const card = trailOf(page, question);
    await expect(card.locator(".eulen-trail-row")).toHaveCount(2, { timeout: 60_000 });
    // The Cancel is stored before the run goes on, so its next check sees it.
    const cancelled = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        /\/v1\/deep-research\/[0-9a-f-]{36}\/cancel$/u.test(response.url()) &&
        response.ok(),
    );
    await card.getByRole("button", { name: "Cancel" }).click();
    await cancelled;
    // The run stops at its next check, once the held searches are answered.
    await releases.pop()?.();
    await expect(card.locator(".eulen-run-status")).toHaveText(said("Stopped"), {
      timeout: 120_000,
    });
    await expect(card.getByRole("button", { name: "Show the research steps" })).toBeVisible();
    await expect(page.locator(".eulen-answer")).toHaveCount(0);
    const stored = messagesSchema.parse(await apiGet(student, `/v1/threads/${threadId}`));
    expect(stored.messages.filter((message) => message.role === "assistant")).toEqual([]);
  });
});
