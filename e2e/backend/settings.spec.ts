/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, type Session } from "./backend";

/**
 * Settings against a real eulen-backend (23-settings-account.md): what a student changes there, checked
 * against what the backend stores. Each test makes its own student.
 */

test.use({ timezoneId: "Africa/Cairo" });

async function openSettings(page: Page, session: Session): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Profile", level: 2 })).toBeVisible({
    timeout: 30_000,
  });
}

const meSchema = z.object({
  display_name: z.string().nullable(),
  university: z.object({ name: z.string() }).nullable(),
  major: z.object({ name: z.string() }).nullable(),
  role: z.string().nullable(),
  web_search_enabled: z.boolean(),
  presence_mode: z.string(),
  timezone: z.string().nullable(),
});

const me = async (session: Session) => meSchema.parse(await apiGet(session, "/v1/me"));

test("saves the profile, and says in Eulen's words when the studies change", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await openSettings(page, student);
  await page.getByLabel("Name", { exact: true }).fill("Lina");
  await page.getByLabel("University").fill("Cairo University");
  await page.getByLabel("Major").fill("Mechanical Engineering");
  await page.getByRole("radio", { name: "To study" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  // The backend's own, fixed message for a change of studies (blueprint §5.10), not a plain "Saved".
  await expect(page.locator(".eulen-toast")).toContainText(/Mechanical Engineering/i, {
    timeout: 15_000,
  });
  const stored = await me(student);
  expect(stored.display_name).toBe("Lina");
  expect(stored.role).toBe("student");
  expect(stored.university?.name).toBeTruthy();
  expect(stored.major?.name).toBeTruthy();
  // Nothing changed now: Save waits for a change.
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  expect(await wcagViolations(page)).toEqual([]);
});

test("keeps this device's time zone, and saves web search and presence at once", async ({
  page,
}) => {
  const student = await newStudent();
  await openSettings(page, student);
  // The account had none: this device's is saved once, in the background (S11).
  await expect.poll(async () => (await me(student)).timezone).toBe("Africa/Cairo");
  await expect(page.getByText(/\(Africa\/Cairo\)/)).toBeVisible();

  // Whatever the backend's default for a new account is, the switch shows it and turns it over.
  const searching = (await me(student)).web_search_enabled;
  const toggle = page.getByRole("switch", { name: "Search the web when it helps" });
  await expect(toggle).toHaveAttribute("aria-checked", String(searching));
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", String(!searching));
  await expect.poll(async () => (await me(student)).web_search_enabled).toBe(!searching);

  await page.getByRole("radio", { name: "Busy" }).check();
  await expect.poll(async () => (await me(student)).presence_mode).toBe("busy");
});

test("turns one kind of email off, and the backend keeps it off", async ({ page }) => {
  const student = await newStudent();
  await openSettings(page, student);
  const usage = page.getByRole("switch", { name: "Usage window" });
  await expect(usage).toBeChecked();
  await usage.click();
  await expect
    .poll(async () => {
      const all = z
        .array(z.object({ category: z.string(), email: z.boolean() }))
        .parse(await apiGet(student, "/v1/notifications/preferences"));
      return all.find((each) => each.category === "usage_window")?.email;
    })
    .toBe(false);
  // Idle has no Council: its kind of email is absent, not greyed (S9).
  await expect(page.getByRole("switch", { name: "Council sessions" })).toHaveCount(0);
});

test("deletes the account after asking once, signs out, and the account cannot open again", async ({
  page,
}) => {
  const student = await newStudent();
  await openSettings(page, student);
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("You’ll be signed out, and the account can’t be restored.");
  await confirm.getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL(/\/sign-in$/, { timeout: 15_000 });
  await expect(page.locator(".eulen-toast", { hasText: "Your account was deleted" })).toBeVisible();

  const refused = await fetch(`${API}/v1/me`, {
    headers: { Authorization: `Bearer ${student.accessToken}` },
  });
  expect(refused.status).toBe(403);
  expect(
    z.object({ error: z.object({ code: z.string() }) }).parse(await refused.json()).error.code,
  ).toBe("account_deleted");

  // Signed in again with the same session, the account says it was deleted, with Sign out only.
  await openDeleted(page, student);
});

async function openDeleted(page: Page, session: Session): Promise<void> {
  await page.evaluate((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "This account was deleted" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
