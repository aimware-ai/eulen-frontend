/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, notify, onPlan, providerScript, type Session } from "./backend";

/**
 * Tasks against the real eulen-backend (30-council-and-tasks.md §6): a page to watch set up in the
 * form and read back in words, a refusal said at its field, a preparation that runs now and lands in
 * its conversation, the controls (pause, resume, change, end), a plan without tasks, and a task's
 * notification leading to its page. The stack runs the scheduler and the scheduled worker.
 */

const script = await providerScript();

const opened: BrowserContext[] = [];

test.afterEach(async () => {
  await Promise.all(opened.splice(0).map((context) => context.close()));
});

async function openAs(browser: Browser, session: Session, path: string): Promise<Page> {
  const context = await browser.newContext({ timezoneId: "Asia/Amman" });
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

const taskSchema = z.object({
  id: z.uuid(),
  status: z.string(),
  rrule: z.string().nullable(),
  instruction: z.string(),
  thread_id: z.uuid().nullable(),
  monitoring_target_url: z.string().nullable(),
});

/** A page to watch, set up through the API as the form would send it. */
function watching(session: Session, instruction: string) {
  return apiSend(session, "POST", "/v1/tasks", {
    kind: "recurring_monitoring",
    instruction,
    schedule_kind: "recurring",
    rrule: "FREQ=DAILY;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
    timezone: "Asia/Amman",
    monitoring_target_url: "https://example.com/syllabus",
  });
}

/** Ends a task from its row's menu, confirming. */
async function endFromRow(page: Page, instruction: string): Promise<void> {
  await page
    .getByRole("list", { name: "Your standing tasks" })
    .getByRole("button", { name: new RegExp(`More for .*${instruction}`, "u") })
    .click();
  await page.getByRole("menuitem", { name: "End task" }).click();
  await page
    .getByRole("alertdialog", { name: "End this task?" })
    .getByRole("button", { name: "End task" })
    .click();
}

/** A Max student whose account keeps time in Amman, as the page's clock does. */
async function maxStudent(): Promise<Session> {
  const student = await newStudent();
  onPlan(student, "max");
  await apiSend(student, "PATCH", "/v1/me/preferences", { timezone: "Asia/Amman" });
  return student;
}

test.describe("Tasks", () => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack");

  test("sets up a page to watch on chosen days and reads it back in words", async ({ browser }) => {
    const student = await maxStudent();
    const page = await openAs(browser, student, "/");
    await page.getByRole("link", { name: "Tasks" }).click();
    await expect(
      page.getByRole("heading", { name: "Hand off work that keeps going" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Set up: Watch a page" }).click();

    const instruction = `Tell me when week 5 is posted ${randomUUID()}`;
    await page
      .getByRole("textbox", { name: "What should I look for on this page?" })
      .fill(instruction);
    await page
      .getByRole("textbox", { name: "The page to watch" })
      .fill("https://example.com/course");
    await expect(page.getByText("Times are in ⁨Asia/Amman⁩.")).toBeVisible();
    await page.getByRole("combobox", { name: "How often" }).click();
    await page.getByRole("option", { name: "On these days" }).click();
    const days = page.getByRole("group", { name: "Days" });
    await days.getByRole("checkbox", { name: "Mon" }).check();
    await days.getByRole("checkbox", { name: "Thu" }).check();
    await page.getByRole("button", { name: "Set up task" }).click();

    await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]{36}$/u);
    const id = page.url().split("/").at(-1) ?? "";
    await expect(page.getByRole("heading", { name: instruction })).toBeVisible();
    await expect(page.getByText("Every Monday and Thursday at 9:00 AM")).toBeVisible();
    await expect(page.getByRole("link", { name: "https://example.com/course" })).toBeVisible();
    const stored = taskSchema.parse(await apiGet(student, `/v1/tasks/${id}`));
    expect(stored.rrule).toBe("FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=0;BYSECOND=0");
    // Without a conversation named, the backend opened one for the task's results (B4).
    expect(stored.thread_id).not.toBeNull();
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("says a page it cannot watch at the address field, keeping what was typed", async ({
    browser,
  }) => {
    const student = await maxStudent();
    const page = await openAs(browser, student, "/tasks/new?type=recurring_monitoring");
    await page.getByRole("textbox", { name: "What should I look for on this page?" }).fill("Watch");
    const url = page.getByRole("textbox", { name: "The page to watch" });
    await url.fill("http://10.0.0.1/admin");
    await page.getByRole("button", { name: "Set up task" }).click();
    await expect(url).toBeFocused();
    await expect(
      page.getByText(
        "That address isn’t a public web page I can watch. Check it, or choose another page.",
      ),
    ).toBeVisible();
    await expect(url).toHaveValue("http://10.0.0.1/admin");
  });

  test("runs a preparation now and leads from its history to the material", async ({ browser }) => {
    const student = await maxStudent();
    const task = taskSchema.parse(
      await apiSend(student, "POST", "/v1/tasks", {
        kind: "deadline_prep",
        instruction: `The thermodynamics midterm ${randomUUID()}`,
        schedule_kind: "deadline",
        timezone: "Asia/Amman",
        run_now: true,
      }),
    );
    const page = await openAs(browser, student, `/tasks/${task.id}`);
    const history = page.getByRole("list", { name: "This task’s runs" });
    await expect(async () => {
      await page.reload();
      await expect(history.getByText("New material is ready")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 90_000 });
    await history.getByRole("link", { name: "Read it" }).click();
    await expect(page).toHaveURL(new RegExp(`/chat/${task.thread_id ?? ""}`, "u"));
    await expect(
      page.getByText("Task material: three practice questions and what to cover next."),
    ).toBeVisible();
  });

  test("pauses, resumes, changes and ends a task", async ({ browser }) => {
    const student = await maxStudent();
    const task = taskSchema.parse(
      await apiSend(student, "POST", "/v1/tasks", {
        kind: "recurring_monitoring",
        instruction: `Watch the syllabus ${randomUUID()}`,
        schedule_kind: "recurring",
        rrule: "FREQ=DAILY;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
        timezone: "Asia/Amman",
        monitoring_target_url: "https://example.com/syllabus",
      }),
    );
    const page = await openAs(browser, student, `/tasks/${task.id}`);
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Task paused").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
    expect(taskSchema.parse(await apiGet(student, `/v1/tasks/${task.id}`)).status).toBe("paused");
    await page.getByRole("button", { name: "Resume" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

    await page.getByRole("link", { name: "Change" }).click();
    await expect(page).toHaveURL(new RegExp(`/tasks/${task.id}/edit$`, "u"));
    const changed = `Watch the reading list ${randomUUID()}`;
    await page.getByRole("textbox", { name: "What should I look for on this page?" }).fill(changed);
    await page.getByRole("button", { name: /^Time, / }).click();
    const columns = page.getByRole("dialog", { name: "Choose a time" });
    await columns
      .getByRole("listbox", { name: "Hour" })
      .getByRole("option", { name: "6", exact: true })
      .click();
    await columns
      .getByRole("listbox", { name: "Minute" })
      .getByRole("option", { name: "30" })
      .click();
    await columns
      .getByRole("listbox", { name: "AM or PM" })
      .getByRole("option", { name: "PM" })
      .click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Time, 6:30 PM" })).toBeVisible();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(new RegExp(`/tasks/${task.id}$`, "u"));
    await expect(page.getByRole("heading", { name: changed })).toBeVisible();
    const stored = taskSchema.parse(await apiGet(student, `/v1/tasks/${task.id}`));
    expect(stored.instruction).toBe(changed);
    expect(stored.rrule).toBe("FREQ=DAILY;BYHOUR=18;BYMINUTE=30;BYSECOND=0");

    await page.getByRole("button", { name: "End task" }).click();
    const dialog = page.getByRole("alertdialog", { name: "End this task?" });
    await expect(dialog.getByRole("button", { name: "Keep task" })).toBeFocused();
    await expect(dialog).toContainText("It’s removed from your tasks");
    await dialog.getByRole("button", { name: "End task" }).click();
    await expect(page.getByText("Task ended").first()).toBeVisible();
    // The student is taken back to the list, which no longer has it: the backend keeps the record (the
    // account's export holds it), the app never shows it again, and the only task gone leaves Eulen.
    await expect(page).toHaveURL(/\/tasks$/u);
    expect(taskSchema.parse(await apiGet(student, `/v1/tasks/${task.id}`)).status).toBe(
      "cancelled",
    );
    const column = page.locator(".eulen-tasks-column");
    await expect(
      column.getByRole("heading", { name: "Hand off work that keeps going" }),
    ).toBeVisible();
    await expect(column.getByText(changed)).toHaveCount(0);
    await expect(column.getByText("Cancelled")).toHaveCount(0);
  });

  test("takes an ended task off the list for good, and leaves Eulen's empty state when none is left", async ({
    browser,
  }) => {
    const student = await maxStudent();
    const older = taskSchema.parse(await watching(student, `Watch the syllabus ${randomUUID()}`));
    const newer = taskSchema.parse(
      await watching(student, `Watch the reading list ${randomUUID()}`),
    );
    const page = await openAs(browser, student, "/tasks");
    const column = page.locator(".eulen-tasks-column");
    const standing = page.getByRole("list", { name: "Your standing tasks" });
    await expect(standing.getByRole("listitem")).toHaveCount(2);
    await expect(column.getByText("2 of 50 standing tasks")).toBeVisible();

    // Ended from its row: gone at once, the neighbour takes focus, the count follows, and the reload
    // cannot bring it back.
    await endFromRow(page, older.instruction);
    await expect(page.getByText("Task ended").first()).toBeVisible();
    await expect(standing.getByRole("listitem")).toHaveCount(1);
    await expect(column.getByText("1 of 50 standing tasks")).toBeVisible();
    await expect(column.getByText(older.instruction)).toHaveCount(0);
    await expect(
      standing.getByRole("link", { name: new RegExp(newer.instruction, "u") }),
    ).toBeFocused();
    expect(taskSchema.parse(await apiGet(student, `/v1/tasks/${older.id}`)).status).toBe(
      "cancelled",
    );
    await page.reload();
    await expect(standing.getByRole("listitem")).toHaveCount(1);
    await expect(column.getByText(older.instruction)).toHaveCount(0);
    await expect(column.getByText("Cancelled")).toHaveCount(0);

    // The last one ended: Eulen, ready, with the three ways in; focus on the way to a new task.
    await endFromRow(page, newer.instruction);
    const heading = column.getByRole("heading", { name: "Hand off work that keeps going" });
    await expect(heading).toBeVisible();
    await expect(column.locator(".eulen-character")).toHaveAttribute("data-state", "idle");
    await expect(column.locator(".eulen-character")).toHaveAttribute("data-size", "large");
    await expect(column.getByRole("link", { name: /^Set up: / })).toHaveCount(3);
    await expect(column.getByRole("link", { name: "New task" })).toBeFocused();
    expect(await wcagViolations(page)).toEqual([]);
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(column.getByText("Cancelled")).toHaveCount(0);
  });

  test("is not there to open or change once ended, and says what became of it", async ({
    browser,
  }) => {
    const student = await maxStudent();
    const task = taskSchema.parse(await watching(student, `Watch the syllabus ${randomUUID()}`));
    await apiSend(student, "PATCH", `/v1/tasks/${task.id}?action=cancel`);
    for (const path of [`/tasks/${task.id}`, `/tasks/${task.id}/edit`]) {
      const page = await openAs(browser, student, path);
      await expect(page.getByRole("heading", { name: "This task isn’t here" })).toBeVisible();
      await expect(page.getByText("It was ended, so it’s no longer in your tasks.")).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to Tasks" }).last()).toBeVisible();
      await expect(page.getByText("Cancelled")).toHaveCount(0);
      expect(await wcagViolations(page)).toEqual([]);
    }
  });

  test("is absent from the rail on a plan without it, and says so at its address", async ({
    browser,
  }) => {
    const student = await newStudent();
    onPlan(student, "pro");
    const page = await openAs(browser, student, "/");
    await expect(page.getByRole("link", { name: "Library" })).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Tasks" })).toHaveCount(0);
    await page.goto("/tasks");
    await expect(page.getByRole("heading", { name: "Tasks aren’t in your plan" })).toBeVisible();
  });

  test("leads a task's notification without a conversation to the task's page", async ({
    browser,
  }) => {
    const student = await maxStudent();
    const task = taskSchema.parse(
      await apiSend(student, "POST", "/v1/tasks", {
        kind: "recurring_monitoring",
        instruction: "Watch for new papers",
        schedule_kind: "recurring",
        rrule: "FREQ=DAILY;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
        timezone: "Asia/Amman",
        monitoring_target_url: "https://example.com/papers",
      }),
    );
    await notify(student, "agent_task_result", {
      task_id: task.id,
      task: "Watch for new papers",
      result_ref: null,
      degraded: true,
      paused: true,
    });
    const page = await openAs(browser, student, "/notifications");
    const row = page.getByRole("link", { name: /Your task couldn’t finish its latest run/u });
    await expect(row).toHaveAttribute("href", `/tasks/${task.id}`);
  });
});
