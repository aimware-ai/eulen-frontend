/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  API,
  backdate,
  elapse,
  newStudent,
  onPlan,
  providerScript,
  scheduleRecap,
  type Session,
} from "./backend";

/**
 * The Dashboard against the real eulen-backend (33-dashboard.md §12): a Plus student's conversations
 * by last activity, their run of days and their weeks from real answered turns, cards come due leading
 * to the review, a recap made by the backend's own weekly sweep with the facts it was phrased from,
 * Max's deadline and its invitation to set up a task, Idle's refusal, and the page in Arabic. Days pass
 * through `backdate.py`, as `elapse.py` passes time for flashcards; turns are real, answered by the
 * scripted provider.
 */

const script = await providerScript();

const opened: BrowserContext[] = [];

test.afterEach(async () => {
  await Promise.all(opened.splice(0).map((context) => context.close()));
});

async function openAs(
  browser: Browser,
  session: Session,
  path: string,
  options: { reducedMotion?: "reduce" } = {},
): Promise<Page> {
  const context = await browser.newContext({ timezoneId: "Asia/Amman", ...options });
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
 * What still moves in the page's main region: each element's transitions of anything but opacity
 * and color with a duration above zero, and each animation still running. Reduced motion
 * (09-motion.md §5) keeps fades and color changes only, so under it this is empty.
 */
async function movingTransitions(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const still =
      /^(opacity|color|background-color|border-color|outline-color|text-decoration-color|fill|stroke)$/;
    const found: string[] = [];
    const main = document.querySelector("main");
    if (!main) throw new Error("no main region");
    for (const element of [main, ...main.querySelectorAll("*")]) {
      const style = getComputedStyle(element);
      const properties = style.transitionProperty.split(",").map((value) => value.trim());
      const durations = style.transitionDuration.split(",").map((value) => value.trim());
      properties.forEach((property, index) => {
        const duration = durations[index % durations.length] ?? "0s";
        if (parseFloat(duration) > 0 && !still.test(property)) {
          found.push(`${element.className || element.tagName}: ${property} ${duration}`);
        }
      });
    }
    for (const animation of main.getAnimations({ subtree: true })) {
      if (animation.playState !== "running" || !(animation.effect instanceof KeyframeEffect))
        continue;
      const animated = animation.effect
        .getKeyframes()
        .flatMap((frame) => Object.keys(frame))
        .filter((key) => !["offset", "easing", "composite", "computedOffset"].includes(key))
        .map((key) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
      const moving = [...new Set(animated)].filter((property) => !still.test(property));
      if (moving.length > 0) {
        const target = animation.effect.target;
        found.push(`${target?.className || target?.tagName || "?"}: animates ${moving.join(" ")}`);
      }
    }
    return found;
  });
}

/**
 * Whether the page scrolls sideways on a 320 px screen with text at 200% (05-layout.md §8), set as the
 * app's own reflow test sets it (`e2e/app/a11y.spec.ts`): wider than the screen, or than its own
 * scrolling column. The weeks' bars may scroll in their own row (components/BarChart.md); nothing they
 * hold may widen the page, which a student's real weeks, drawn only with real study days, would show.
 */
async function scrollsSidewaysWhenNarrow(page: Page): Promise<boolean> {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  return page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll(".eulen-settings-page")].some(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  );
}

/**
 * A request to the API from the test, sent once more if the server had closed the idle kept-alive
 * connection under it (undici's "other side closed"). Every write carries an `Idempotency-Key`, so a
 * write sent again is the same write.
 */
async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return fetch(url, init);
  }
}

/** Writes to the API as `session`'s student, outside the page, with a fresh `Idempotency-Key`. */
async function apiSend(session: Session, method: string, path: string, body?: unknown) {
  const response = await request(`${API}${path}`, {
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

const threadSchema = z.object({ id: z.uuid() });
const taskSchema = z.object({ id: z.uuid(), thread_id: z.uuid() });

/** Opens a conversation and names it, as a student renaming it would. */
async function conversation(session: Session, title: string): Promise<string> {
  const { id } = threadSchema.parse(await apiSend(session, "POST", "/v1/threads"));
  await apiSend(session, "PATCH", `/v1/threads/${id}`, { title });
  return id;
}

const dashboardSchema = z.object({
  streak: z.object({ days: z.number(), active_today: z.boolean() }),
  cards_due: z.number(),
  latest_recap: z
    .object({
      summary: z.string(),
      facts: z.object({ days_studied: z.number(), task_results: z.array(z.string()).default([]) }),
      language: z.string().nullable(),
    })
    .nullable(),
  monitoring_results: z.array(z.object({ instruction: z.string() })).default([]),
  courses_due: z
    .array(z.object({ course: z.object({ id: z.uuid() }), due: z.number() }))
    .default([]),
});

/** Catalogue courses, as `GET /v1/courses` finds them. */
const coursesSchema = z.array(z.object({ id: z.uuid(), name_en: z.string() }));

/** Reads the API as `session`'s student, outside the page. */
async function apiRead(session: Session, path: string): Promise<unknown> {
  const response = await request(`${API}${path}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(response.status, await response.clone().text()).toBe(200);
  return response.json();
}

const dashboardOf = async (session: Session) =>
  dashboardSchema.parse(await apiRead(session, "/v1/dashboard"));

/**
 * One answered turn in a conversation, sent through the API and read to the end of its stream, then
 * waited on until the backend's post-turn job has counted the day (`record_activity`).
 */
async function answeredTurn(session: Session, threadId: string): Promise<void> {
  const response = await request(`${API}/v1/threads/${threadId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    body: JSON.stringify({ content: `Explain entropy (${randomUUID()})` }),
  });
  expect(response.ok, await response.clone().text()).toBe(true);
  const stream = await response.text();
  expect(stream).toContain("event: done");
  await expect
    .poll(async () => (await dashboardOf(session)).streak.active_today, { timeout: 30_000 })
    .toBe(true);
}

/**
 * Noon in Amman (UTC+3, no daylight saving) `days` calendar days from today there: "in 3 days" whatever
 * the hour the test runs, since the page counts calendar days in the account's zone.
 */
function noonInAmman(days: number): string {
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const noon = Date.parse(`${today}T12:00:00+03:00`) + days * 86_400_000;
  return new Date(noon).toISOString();
}

/** A Plus student whose account keeps time in Amman, as the page's clock does. */
async function plusStudent(): Promise<Session> {
  const student = await newStudent();
  onPlan(student, "plus");
  await apiSend(student, "PATCH", "/v1/me/preferences", { timezone: "Asia/Amman" });
  return student;
}

const setSchema = z.object({ id: z.uuid() });
const cardsSchema = z.array(z.object({ id: z.uuid() }));

test.describe("The Dashboard", () => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack");

  test("shows a Plus student's conversations by last activity and their run of days", async ({
    browser,
  }) => {
    const student = await plusStudent();
    const older = await conversation(student, `Thermodynamics ${randomUUID().slice(0, 8)}`);
    await answeredTurn(student, older);
    // A day passes: yesterday's turn, then a conversation opened today, then the older one again.
    await backdate(student, 1);
    const newer = await conversation(student, `Essay outline ${randomUUID().slice(0, 8)}`);
    await answeredTurn(student, older);

    const page = await openAs(browser, student, "/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
    const dashboardLink = page.getByRole("link", { name: "Dashboard" });
    await expect(dashboardLink).toHaveAttribute("aria-current", "page");

    const recent = page.getByRole("list", { name: "Your recent conversations" });
    const links = recent.getByRole("link");
    // Most recently active first: the conversation opened a day earlier, active again today.
    await expect(links.nth(0)).toHaveAttribute("href", `/chat/${older}`);
    await expect(links.nth(1)).toHaveAttribute("href", `/chat/${newer}`);

    // The run as the page's figure; the longest run beside it can say the same words.
    await expect(page.locator(".eulen-dashboard-figure")).toHaveText("2 days in a row");
    await expect(page.getByText("Including today.")).toBeVisible();
    await expect(page.getByText("Days you studied, by week")).toBeVisible();
    // Nothing due and no tasks on Plus: no "Up next" at all.
    await expect(page.getByRole("heading", { name: "Up next" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Allowance" })).toBeVisible();
    // Full motion here, so the reduced-motion check below has something it would catch.
    expect(await movingTransitions(page)).not.toEqual([]);
    expect(await wcagViolations(page)).toEqual([]);
    await expect.poll(() => scrollsSidewaysWhenNarrow(page)).toBe(false);

    await links.nth(0).click();
    await expect(page).toHaveURL(new RegExp(`/chat/${older}$`));
  });

  test("puts due cards first and shows the week's recap with the facts behind it", async ({
    browser,
  }) => {
    const student = await plusStudent();
    const thread = await conversation(student, `Organic chemistry ${randomUUID().slice(0, 8)}`);
    await answeredTurn(student, thread);
    // Into the middle of last week (Monday to Sunday, the recap's week), then the backend's own sweep.
    const weekday = (new Date().getUTCDay() + 6) % 7;
    await backdate(student, weekday + 4);
    await scheduleRecap(student);
    await expect
      .poll(async () => (await dashboardOf(student)).latest_recap?.summary ?? null, {
        timeout: 60_000,
      })
      .toBe("Scripted recap: you studied on 1 of 7 days this week.");

    const set = setSchema.parse(
      await apiSend(student, "POST", "/v1/card-sets", {
        title: `Reactions ${randomUUID().slice(0, 8)}`,
        kind: "flashcards",
        cards: [
          { kind: "flashcard", prompt: "SN1 rate law", answer: "First order" },
          { kind: "flashcard", prompt: "SN2 rate law", answer: "Second order" },
        ],
      }),
    );
    const cards = cardsSchema.parse(await apiRead(student, `/v1/card-sets/${set.id}/cards`));
    await apiSend(student, "POST", `/v1/card-sets/${set.id}/attempts`, {
      results: cards.map((card) => ({ card_id: card.id, correct: true })),
    });
    await elapse(student, 24 * 60);
    expect((await dashboardOf(student)).cards_due).toBe(2);

    // A device that asks for less motion (09-motion.md): the page and what opens on it move nothing.
    const page = await openAs(browser, student, "/dashboard", { reducedMotion: "reduce" });
    await expect(page.getByRole("heading", { name: "Up next" })).toBeVisible();
    await expect(page.getByText("2 cards are due for review")).toBeVisible();

    const recap = page.getByRole("region", { name: "Your week" });
    const summary = recap.getByText("Scripted recap: you studied on 1 of 7 days this week.");
    await expect(summary).toHaveAttribute("lang", "en");
    await recap.getByRole("button", { name: "What this recap is drawn from" }).click();
    await expect(recap.getByText("1 of 7", { exact: true })).toBeVisible();
    // The backend's own list of recaps holds only this one, which is not shown twice.
    await recap.getByRole("button", { name: "Earlier weeks" }).click();
    await expect(recap.getByText("No earlier recaps yet.")).toBeVisible();
    expect(await movingTransitions(page)).toEqual([]);
    expect(await wcagViolations(page)).toEqual([]);

    // The week as a picture: its numbers, never the conversation's title or the recap's words.
    await recap.getByRole("button", { name: "Share this week" }).click();
    const sharing = page.getByRole("dialog", { name: "Share your week" });
    const picture = sharing.getByRole("img");
    await expect(picture).toHaveAccessibleName(/My study week/);
    await expect(picture).not.toHaveAccessibleName(/Organic chemistry|Scripted recap/);
    const saved = page.waitForEvent("download");
    await sharing.getByRole("button", { name: "Save image" }).click();
    expect((await saved).suggestedFilename()).toMatch(/^eulen-week-\d{4}-\d{2}-\d{2}\.png$/);
    await page.keyboard.press("Escape");
    await expect(sharing).toBeHidden();

    await page.getByRole("link", { name: "Review due cards" }).click();
    await expect(page).toHaveURL(/\/cards\/review$/);
  });

  test("names the course of each due review, and lists the courses the student is working in", async ({
    browser,
  }) => {
    const student = await plusStudent();
    // Two courses of the catalogue the stack loads: whichever its search lists first.
    const found = coursesSchema.parse(await apiRead(student, "/v1/courses?q=a&limit=2"));
    const [reviewed, talked] = found;
    if (reviewed === undefined || talked === undefined) {
      throw new Error("The catalogue the stack loads should hold two courses with an “a”.");
    }

    // A set filed under one course, reviewed and then come due.
    const set = setSchema.parse(
      await apiSend(student, "POST", "/v1/card-sets", {
        title: `Course set ${randomUUID().slice(0, 8)}`,
        kind: "flashcards",
        course_id: reviewed.id,
        cards: [
          { kind: "flashcard", prompt: "First", answer: "One" },
          { kind: "flashcard", prompt: "Second", answer: "Two" },
        ],
      }),
    );
    const cards = cardsSchema.parse(await apiRead(student, `/v1/card-sets/${set.id}/cards`));
    await apiSend(student, "POST", `/v1/card-sets/${set.id}/attempts`, {
      results: cards.map((card) => ({ card_id: card.id, correct: true })),
    });
    await elapse(student, 24 * 60);
    // Then a conversation filed under the other, the latest work of all.
    await apiSend(student, "POST", "/v1/threads", { course_id: talked.id });
    expect((await dashboardOf(student)).courses_due).toEqual([
      { course: expect.objectContaining({ id: reviewed.id }), due: 2 },
    ]);

    const page = await openAs(browser, student, "/dashboard");
    const byCourse = page.getByRole("list", { name: "Due in each course" });
    const due = byCourse.getByRole("link");
    await expect(due).toHaveCount(1);
    await expect(due).toHaveAttribute("href", `/cards/review?course=${reviewed.id}`);
    await expect(due).toContainText(reviewed.name_en);
    await expect(due).toContainText("2 cards due");

    const working = page.getByRole("list", { name: "Courses you’re working in" }).getByRole("link");
    await expect(working).toHaveCount(2);
    await expect(working.nth(0)).toHaveAttribute("href", `/courses/${talked.id}`);
    await expect(working.nth(1)).toHaveAttribute("href", `/courses/${reviewed.id}`);
    expect(await wcagViolations(page)).toEqual([]);

    await due.click();
    await expect(page).toHaveURL(
      (url) => url.pathname === "/cards/review" && url.searchParams.get("course") === reviewed.id,
    );
  });

  test("shows a Max student's deadline, and invites one with no task to set one up", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "max");
    await apiSend(student, "PATCH", "/v1/me/preferences", { timezone: "Asia/Amman" });

    const page = await openAs(browser, student, "/dashboard");
    // A new Max student: the invitation to start, and to hand off work.
    await expect(page.getByRole("heading", { name: "Your studying, in one place" })).toBeVisible();
    await expect(page.getByText("Hand off work that keeps going")).toBeVisible();
    await expect(page.getByRole("link", { name: "Set up a task" })).toHaveAttribute(
      "href",
      "/tasks/new",
    );
    expect(await wcagViolations(page)).toEqual([]);

    const instruction = `The organic chemistry final ${randomUUID().slice(0, 8)}`;
    const task = z.object({ id: z.uuid() }).parse(
      await apiSend(student, "POST", "/v1/tasks", {
        kind: "deadline_prep",
        instruction,
        schedule_kind: "deadline",
        timezone: "Asia/Amman",
        deadline_at: noonInAmman(3),
        prepare_before: "one_day",
      }),
    );
    await page.reload();
    // The task's own conversation is named after it too: the deadline is the one coming up.
    const deadline = page
      .getByRole("list", { name: "Coming up" })
      .getByRole("link", { name: new RegExp(instruction) });
    await expect(deadline).toHaveAttribute("href", `/tasks/${task.id}`);
    await expect(deadline).toContainText("Due in 3 days");
    await expect(page.getByText("Hand off work that keeps going")).toHaveCount(0);
  });

  test("keeps what an ended task found: still on the page and in the week's recap", async ({
    browser,
  }) => {
    // A preparation run now, then a recap: two waits for the backend's own jobs.
    test.slow();
    const student = await newStudent();
    onPlan(student, "max");
    await apiSend(student, "PATCH", "/v1/me/preferences", { timezone: "Asia/Amman" });
    // Studied in the week the recap is made for.
    await answeredTurn(
      student,
      await conversation(student, `Thermodynamics ${randomUUID().slice(0, 8)}`),
    );

    const instruction = `The thermodynamics midterm ${randomUUID().slice(0, 8)}`;
    const task = taskSchema.parse(
      await apiSend(student, "POST", "/v1/tasks", {
        kind: "deadline_prep",
        instruction,
        schedule_kind: "deadline",
        timezone: "Asia/Amman",
        run_now: true,
      }),
    );
    const found = async () =>
      (await dashboardOf(student)).monitoring_results.map((finding) => finding.instruction);
    await expect.poll(found, { timeout: 90_000 }).toContain(instruction);

    // The student ends it. What it found is not theirs to lose with it (33-dashboard.md D20): the
    // page never filters by a task's state, and nor does the backend.
    await apiSend(student, "PATCH", `/v1/tasks/${task.id}?action=cancel`);
    expect(
      z.object({ status: z.string() }).parse(await apiRead(student, `/v1/tasks/${task.id}`)),
    ).toEqual({ status: "cancelled" });
    expect(await found()).toContain(instruction);

    // Into the middle of last week, then the backend's own sweep, as the recap's test does.
    const weekday = (new Date().getUTCDay() + 6) % 7;
    await backdate(student, weekday + 4);
    await scheduleRecap(student);
    await expect
      .poll(async () => (await dashboardOf(student)).latest_recap?.facts.task_results ?? [], {
        timeout: 60_000,
      })
      .toContain(instruction);
    expect(await found()).toContain(instruction);

    const page = await openAs(browser, student, "/dashboard");
    const finding = page
      .getByRole("list", { name: "Found by your tasks" })
      .getByRole("link", { name: new RegExp(instruction) });
    await expect(finding).toHaveAttribute("href", new RegExp(`^/chat/${task.thread_id}\\?at=`));
    const recap = page.getByRole("region", { name: "Your week" });
    await recap.getByRole("button", { name: "What this recap is drawn from" }).click();
    await expect(
      recap
        .locator(".eulen-fact")
        .filter({ hasText: "Found by your tasks" })
        .getByText(instruction),
    ).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);

    // The finding leads to what the task wrote, in the task's own conversation.
    await finding.click();
    await expect(page).toHaveURL(new RegExp(`/chat/${task.thread_id}`));
    await expect(
      page.getByText("Task material: three practice questions and what to cover next."),
    ).toBeVisible();
  });

  test("is absent from an Idle student's rail and says why at its address", async ({ browser }) => {
    const student = await newStudent();
    const page = await openAs(browser, student, "/dashboard");
    await expect(
      page.getByRole("heading", { name: "The Dashboard isn’t in your plan" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
    await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(0);
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("words the page in Arabic, right to left", async ({ browser }) => {
    const student = await plusStudent();
    await apiSend(student, "PATCH", "/v1/me/preferences", { preferred_language: "ar" });
    const thread = await conversation(student, `الديناميكا الحرارية ${randomUUID().slice(0, 8)}`);
    await answeredTurn(student, thread);

    const page = await openAs(browser, student, "/dashboard");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("لوحة المتابعة");
    await expect(page.getByRole("heading", { name: "تابِع من حيث توقفت" })).toBeVisible();
    // The longest streak is one day too, and reads the same: the current one is the figure.
    await expect(
      page.getByRole("paragraph").filter({ hasText: "يوم واحد على التوالي" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "الرصيد" })).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);
    await expect.poll(() => scrollsSidewaysWhenNarrow(page)).toBe(false);
  });
});
