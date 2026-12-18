/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, newStudent, pausePlan, putOnPlan, repeatableFetch, type Session } from "./backend";

/**
 * Every screen with nothing to show, against a real eulen-backend (docs/design/17-character.md §9): a new
 * student's own empty views are one family. Each carries Eulen, large, ready and drawn for the eye alone,
 * above a level-2 line, once; the page that is a writing surface keeps words only (32-writer.md B10).
 * Split over several students, as one account may read only so much a minute.
 */

async function openApp(page: Page, session: Session, path: string, locale = "en"): Promise<void> {
  await page.addInitScript(
    ([raw, language]) => {
      window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
      window.localStorage.setItem("eulen.locale", language);
    },
    [session.raw, locale] as const,
  );
  await page.goto(path);
}

/** A Max student: every screen is theirs, with nothing in any of them yet. */
async function maxStudent(language = "en"): Promise<Session> {
  const student = await newStudent();
  // Not `onPlan`, whose `spawnSync` holds this process while the server closes the connection the sign-in
  // left open ("other side closed" on the next write); and the write is sent again once if it still is.
  await putOnPlan(student, "max");
  const saved = await repeatableFetch(`${API}/v1/me/preferences`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${student.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ preferred_language: language }),
  });
  expect(saved.status, await saved.clone().text()).toBe(200);
  return student;
}

/** The page's own empty view: Eulen, once, above its line, and nothing announced. */
async function expectEmptyView(
  page: Page,
  heading: string,
  state: "idle" | "sleeping" = "idle",
): Promise<void> {
  const view = page.locator(".eulen-state-message[data-tone='empty']");
  await expect(view).toHaveCount(1);
  await expect(view.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  const character = view.locator(".eulen-character");
  await expect(character).toHaveCount(1);
  await expect(character).toHaveAttribute("data-state", state);
  await expect(character).toHaveAttribute("data-size", "large");
  await expect(character).toHaveAttribute("aria-hidden", "true");
  await expect(view).not.toHaveAttribute("role", /.+/u);
  // The whole page has the one figure: no second, beside the view or in the rail.
  await expect(page.locator(".eulen-character")).toHaveCount(1);
}

test.describe("English", () => {
  test("Flashcards, the Library and its empty search, and Study groups", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await maxStudent();
    await openApp(page, student, "/cards");
    await expectEmptyView(page, "No sets yet");
    expect(await wcagViolations(page)).toEqual([]);

    await page.getByRole("link", { name: "Library" }).click();
    await expectEmptyView(page, "Your Library is empty.");

    // A search with no match is the same view, with its own way back.
    await page.getByRole("searchbox", { name: "Search your Library" }).fill("zzzz");
    await expectEmptyView(page, "No items match.");
    await expect(page.getByRole("button", { name: "Clear search and filters" })).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);

    await page.getByRole("link", { name: "Study groups" }).click();
    await expectEmptyView(page, "No study groups yet");
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("Tasks, Notifications and the Dashboard's welcome", async ({ page, browserName }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await maxStudent();
    await openApp(page, student, "/tasks");
    await expectEmptyView(page, "Hand off work that keeps going");
    expect(await wcagViolations(page)).toEqual([]);

    await page.getByRole("link", { name: "Notifications" }).click();
    await expectEmptyView(page, "Nothing yet");

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expectEmptyView(page, "Your studying, in one place");
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("Tasks on a paused plan: the same view, asleep, with nothing to set up", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await maxStudent();
    // Paused as a failed payment pauses it: Max is held, nothing of it is in force, nothing is lost.
    await pausePlan(student);
    await openApp(page, student, "/tasks");
    await expectEmptyView(page, "Hand off work that keeps going", "sleeping");
    // The plan's own notice says why, once, with the way to its plans; there is nothing here to start.
    await expect(page.getByText(/Your plan doesn’t include tasks right now/u)).toBeVisible();
    await expect(page.getByRole("link", { name: "See plans" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Set up: / })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "New task" })).toHaveCount(0);
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("Archived conversations, and Search before and after typing", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await maxStudent();
    await openApp(page, student, "/archived");
    await expectEmptyView(page, "Nothing archived");
    expect(await wcagViolations(page)).toEqual([]);

    await page.goto("/search");
    await expectEmptyView(page, "Find a conversation");

    await page.getByRole("searchbox", { name: "Search conversations" }).fill("zzzz");
    await expectEmptyView(page, "No conversations match");
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("the Writer keeps words alone, the one documented exception", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await maxStudent();
    await openApp(page, student, "/writer");
    const view = page.locator(".eulen-state-message[data-tone='empty']");
    await expect(view.getByRole("heading", { level: 2, name: "No documents yet" })).toBeVisible();
    await expect(page.locator(".eulen-character")).toHaveCount(0);
    expect(await wcagViolations(page)).toEqual([]);
  });
});

test.describe("Arabic", () => {
  test("the same views, mirrored", async ({ page, browserName }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await maxStudent("ar");
    await openApp(page, student, "/groups", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expectEmptyView(page, "لا توجد مجموعات دراسة بعد");
    expect(await wcagViolations(page)).toEqual([]);

    await page.getByRole("link", { name: "المهام" }).click();
    await expectEmptyView(page, "سلّم عملًا يستمر من تلقاء نفسه");
    expect(await wcagViolations(page)).toEqual([]);

    await page.getByRole("link", { name: /^الإشعارات/u }).click();
    await expectEmptyView(page, "لا شيء بعد");
    expect(await wcagViolations(page)).toEqual([]);
  });
});
