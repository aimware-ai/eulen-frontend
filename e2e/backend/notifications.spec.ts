/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, notify, onPlan, type Session, storedThread } from "./backend";

/**
 * Notifications against a real eulen-backend (27-notifications.md §12): a notification the backend
 * raises reaches an open tab live on `/v1/events`, is said once as a toast and counted in the rail,
 * lists on the page, is marked read by being seen, and a task's result leads to the thread it is in.
 * The notifications are raised by the backend's own `Notifier` (`e2e/backend-stack/notify.py`), as its
 * jobs raise them; nothing is written around it.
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

const unreadCount = async (session: Session) =>
  z.object({ count: z.number() }).parse(await apiGet(session, "/v1/notifications/unread-count"))
    .count;

/** The rail's Notifications row, whose name carries the count. */
const railRow = (page: Page, name: string | RegExp) =>
  page.getByRole("navigation").getByRole("link", { name });

/**
 * Waits until the page follows the account's notification stream, which opens once the first screen is
 * idle: a notification raised before then would be read on the next visit, not live.
 */
async function following(page: Page): Promise<void> {
  await page.waitForResponse(
    (response) => response.url().endsWith("/v1/events") && response.status() === 200,
    { timeout: 20_000 },
  );
}

test("a notification arrives live, is counted, listed, and read by being seen", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const streamed = following(page);
  await openApp(page, student, "/");
  await expect(railRow(page, "Notifications")).toBeVisible();
  await streamed;

  await notify(student, "usage_window", {
    pool: "general",
    window: "5h",
    reset: false,
    windows: ["5h"],
  });

  // Said once, where the student is: a toast with one action, and the count in the rail.
  const toast = page.locator(".eulen-toast", {
    hasText: "You’re close to the end of your messages",
  });
  await expect(toast).toBeVisible();
  await expect(toast.getByRole("button", { name: "Open" })).toBeVisible();
  await expect(railRow(page, "Notifications 1 new notification")).toBeVisible();
  expect(await unreadCount(student)).toBe(1);

  await railRow(page, "Notifications 1 new notification").click();
  await expect(page).toHaveURL(/\/notifications$/u);
  const list = page.getByRole("list", { name: "Your notifications" });
  const row = list.getByRole("listitem").first();
  await expect(row).toContainText("You’re close to the end of your messages");
  await expect(row.getByText("New")).toBeVisible();
  await expect(row.getByRole("link")).toHaveAttribute("href", "/plan");

  // Seen is read: the backend's count goes to zero, the rail's badge leaves, "New" stays this visit.
  await expect.poll(() => unreadCount(student)).toBe(0);
  await expect(railRow(page, "Notifications")).toBeVisible();
  await expect(row.getByText("New")).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);

  // On the page, an arrival is announced and drawn at the top, not toasted. A streak is told only on a
  // plan with a Dashboard.
  onPlan(student, "plus");
  await notify(student, "streak_milestone", { days: 7 });
  await expect(list.getByRole("listitem").first()).toContainText("7 days in a row");
  await expect(page.locator(".eulen-toast", { hasText: "7 days in a row" })).toHaveCount(0);
  await expect.poll(() => unreadCount(student)).toBe(0);

  // A later visit shows nothing as new.
  await page.reload();
  await expect(list.getByRole("listitem").first()).toContainText("7 days in a row");
  await expect(list.getByText("New")).toHaveCount(0);
});

test("a task's result leads to the thread it is in", async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const headers = {
    Authorization: `Bearer ${student.accessToken}`,
    "Content-Type": "application/json",
  };
  const opened = await fetch(`${API}/v1/threads`, { method: "POST", headers });
  expect(opened.status).toBe(201);
  const { id: threadId } = z.object({ id: z.uuid() }).parse(await opened.json());
  const sent = await fetch(`${API}/v1/threads/${threadId}/messages`, {
    method: "POST",
    headers,
    body: JSON.stringify({ content: "What did this week's reading cover?" }),
  });
  expect(sent.status).toBe(200);
  // Read the turn's stream to its end, so the answer is stored.
  await sent.text();
  const answer = (await storedThread(student, threadId)).messages.findLast(
    (message) => message.role === "assistant",
  );
  expect(answer).toBeDefined();

  await notify(student, "agent_task_result", {
    task_id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a99",
    task: "Weekly reading",
    result_ref: answer?.id ?? null,
    degraded: false,
    paused: false,
  });
  await openApp(page, student, "/notifications");
  const row = page.getByRole("list", { name: "Your notifications" }).getByRole("listitem").first();
  await expect(row).toContainText("Your task has a new result");
  await row.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/chat/${threadId}$`, "u"));
});

test("with none yet, says so with Eulen and leads to what can be chosen", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await openApp(page, student, "/notifications");
  await expect(page.getByRole("heading", { name: "Nothing yet" })).toBeVisible();
  await expect(page.locator(".eulen-character")).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".eulen-character")).toHaveAttribute("data-size", "large");
  // One way on, inside the empty view, with no second link left floating above it.
  const choose = page.getByRole("link", { name: "Choose what you’re notified about" });
  await expect(choose).toHaveCount(1);
  expect(await wcagViolations(page)).toEqual([]);
  await choose.click();
  await expect(page).toHaveURL(/\/settings#notifications$/u);
});

test("the page and the rail in Arabic", async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  // Signed in, the interface's language is the account's (03-ia-map.md §3).
  const saved = await fetch(`${API}/v1/me/preferences`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${student.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ preferred_language: "ar" }),
  });
  expect(saved.status, await saved.clone().text()).toBe(200);
  onPlan(student, "plus");
  await notify(student, "streak_milestone", { days: 30 });
  await openApp(page, student, "/notifications", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(railRow(page, /^الإشعارات/u)).toBeVisible();
  const row = page.getByRole("list", { name: "إشعاراتك" }).getByRole("listitem").first();
  await expect(row).toContainText("٣٠ يومًا على التوالي");
  expect(await wcagViolations(page)).toEqual([]);
});

test("in narrow space the content fills the width and the rail's button says what is new", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  await page.setViewportSize({ width: 390, height: 844 });
  const student = await newStudent();
  await notify(student, "billing", {
    seat_ends_on: "2026-12-16",
    institution: "Kingsbridge University",
    charge: false,
  });
  await openApp(page, student, "/");
  const railButton = page.getByRole("button", { name: "Open sidebar" });
  await expect(railButton).toHaveAttribute("aria-description", "1 new notification");
  // The content takes the whole width whatever it holds, the rail being a sheet outside the grid.
  const contentWidth = () =>
    page.locator(".eulen-workspace-content").evaluate((element) => element.clientWidth);
  expect(await contentWidth()).toBe(390);
  await railButton.click();
  await page.getByRole("link", { name: "Notifications 1 new notification" }).click();
  await expect(page.getByRole("list", { name: "Your notifications" })).toBeVisible();
  expect(await contentWidth()).toBe(390);
  await expect(railButton).not.toHaveAttribute("aria-description", /.+/u);
});
