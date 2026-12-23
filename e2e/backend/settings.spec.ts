/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, notify, remember, type Session, setUp, studied } from "./backend";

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

test("lists its chapters, and its contents take the student to one and name it in the address", async ({
  page,
}) => {
  const student = await newStudent();
  await openSettings(page, student);
  // Five chapters, in the order the page reads (23-settings-account.md §3).
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText([
    "Profile",
    "Eulen",
    "Look and sound",
    "Notifications",
    "Account",
  ]);
  // In wide space, the chapters' names alone, with no label of their own.
  const contents = page.getByRole("navigation", { name: "Settings", exact: true });
  await expect(contents.getByRole("link")).toHaveCount(5);
  await expect(contents).toHaveText(/^01\s*Profile\s*02\s*Eulen/);

  const steps = await page.evaluate(() => window.history.length);
  // More lands above the chapter on the way to it (the chapter before it grows at the travel's first
  // step): the travel goes on to where the chapter now is, and ends exactly there.
  const before = page.getByRole("region", { name: "Look and sound", exact: true });
  await landAtNextScroll(before, 300);
  await contents.getByRole("link", { name: "Notifications" }).click();
  await expect(page).toHaveURL(/\/settings#notifications$/);
  const heading = page.getByRole("heading", { name: "Notifications", level: 2 });
  await expect(heading).toBeFocused();
  // Named in the address in place of the page's own step: Back still leaves Settings.
  expect(await page.evaluate(() => window.history.length)).toBe(steps);
  // Everything the page reads has arrived by now (what Eulen remembers, the kinds of notification,
  // and last how the account signs in), and the chapter is where it was brought, not pushed away.
  await expect(page.getByText(/^Nothing yet\./)).toBeVisible();
  await expect(page.getByText("Password", { exact: true })).toBeVisible();
  await expect(heading).toBeInViewport();
  await expect(page.getByRole("group", { name: "Usage window" })).toBeInViewport();
  await expect.poll(() => restOf(page, "Notifications")).toBeLessThan(1);
  await expect(before).toHaveCSS("padding-bottom", "300px");
  // The travel is over, and the chapter still kept: more arriving brings it back.
  await grow(before, 330);
  await expect.poll(() => restOf(page, "Notifications")).toBeLessThan(1);

  // The page is moved by something other than the student or the page itself, back to its start:
  // the chapter is not held against that, then or when the page next changes size.
  const scroller = page.locator(".eulen-settings-page");
  await scroller.evaluate((column) => column.scrollTo(0, 0));
  await expect(heading).not.toBeInViewport();
  expect(await scrollsAfterGrowing(before, 360)).toBe(false);
  expect(await scroller.evaluate((column) => column.scrollTop)).toBe(0);

  // Choosing the chapter already named goes there again. This time someone else's scroll cuts the
  // travel short at its first step: the page is left where that put it, then and when it next
  // changes size.
  await scroller.evaluate((column) => {
    column.addEventListener(
      "scroll",
      () => {
        column.scrollTop = 0;
      },
      { once: true },
    );
    column.addEventListener("scrollend", () => column.setAttribute("data-cut-short", ""), {
      once: true,
    });
  });
  await contents.getByRole("link", { name: "Notifications" }).click();
  await expect(scroller).toHaveAttribute("data-cut-short", "");
  expect(await scrollsAfterGrowing(before, 400)).toBe(false);
  await expect(heading).not.toBeInViewport();

  // And once more, with nothing in its way.
  await contents.getByRole("link", { name: "Notifications" }).click();
  await expect.poll(() => restOf(page, "Notifications")).toBeLessThan(1);

  // Where the chapters' margins stand above their columns, as on a phone, the page is the chapters
  // alone.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(contents).toBeHidden();
  await expect(page.getByRole("region", { name: "Profile", exact: true })).toBeVisible();
});

/**
 * How far a chapter's top edge lies from where the page's content begins (the scrolling column's own
 * margin above it), in CSS px, either way. A page scrolls by whole pixels and a chapter can begin part of
 * the way into one, so a chapter brought there rests within one pixel of it. The chapter is looked for on
 * the page itself: the area the app's brief messages appear in is a region named "Notifications" too.
 */
function restOf(page: Page, chapter: string): Promise<number> {
  const column = page.locator(".eulen-settings-page");
  return column.getByRole("region", { name: chapter, exact: true }).evaluate((part) => {
    const scroller = part.closest(".eulen-settings-page");
    if (scroller === null) throw new Error("The chapter is not in the page's scrolling column");
    const lead = Number.parseFloat(getComputedStyle(scroller).paddingTop);
    return Math.abs(part.getBoundingClientRect().top - scroller.getBoundingClientRect().top - lead);
  });
}

/**
 * Gives `part` `room` px more at its end, as what is still loading above the chapter after it does when
 * it arrives, and lets two frames pass, so the page has heard of its new size.
 */
async function grow(part: Locator, room: number): Promise<void> {
  await part.evaluate(
    (element, px) =>
      new Promise<void>((done) => {
        element.style.paddingBlockEnd = `${px}px`;
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }),
    room,
  );
}

/**
 * Gives `part` `room` px more at its end, then watches the page's column for thirty frames: whether it
 * was scrolled in that time, long enough for a travel begun in answer to show. Two frames pass first,
 * so the report of a scroll made just before is not taken for one.
 */
function scrollsAfterGrowing(part: Locator, room: number): Promise<boolean> {
  return part.evaluate(
    (element, px) =>
      new Promise<boolean>((done) => {
        const column = element.closest(".eulen-settings-page");
        let scrolled = false;
        const note = () => {
          scrolled = true;
        };
        let frames = 0;
        const wait = () => {
          frames += 1;
          if (frames === 2) {
            column?.addEventListener("scroll", note);
            element.style.paddingBlockEnd = `${px}px`;
          }
          if (frames < 32) {
            requestAnimationFrame(wait);
          } else {
            column?.removeEventListener("scroll", note);
            done(scrolled);
          }
        };
        requestAnimationFrame(wait);
      }),
    room,
  );
}

/**
 * Gives `part` `room` px more at its end at the next scroll of the page's column to be reported, before
 * the page itself hears of that scroll: more arriving above a chapter at a moment the test chooses.
 */
function landAtNextScroll(part: Locator, room: number): Promise<void> {
  return part.evaluate((element, px) => {
    const column = element.closest(".eulen-settings-page");
    const land = (event: Event) => {
      if (event.target !== column) return;
      document.removeEventListener("scroll", land, true);
      element.style.paddingBlockEnd = `${px}px`;
    };
    document.addEventListener("scroll", land, true);
  }, room);
}

test("brings a chapter the address names to the same place in every browser, and keeps it there", async ({
  page,
}) => {
  const student = await newStudent();
  // Something to load above the chapter after the page is drawn: what Eulen remembers.
  await remember(student, 3);
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, student.raw);
  await page.goto("/settings#look");
  await expect(page.getByRole("heading", { name: "Look and sound", level: 2 })).toBeFocused({
    timeout: 30_000,
  });
  // Every part above and below it has loaded.
  await expect(page.locator(".eulen-memory-content")).toHaveCount(3);
  await expect(page.getByRole("group", { name: "Usage window" })).toBeVisible();
  // Its rule rests where the page's content begins: not pushed down by what loaded above it since, and
  // in the same place whichever browser draws it.
  await expect.poll(() => restOf(page, "Look and sound")).toBeLessThan(1);

  // More arrives above it while one of the page's own scrolls has yet to be reported: the chapter
  // is brought back all the same. On CI (run 49965235408, Firefox) five answers landed within 52 ms
  // of the chapter's arrival, the scroll that had brought it back after one was reported once the
  // next had pushed it, that scroll was taken for someone else's, and the chapter was left
  // 287.67 px away. Memory's own room stands in for what arrives, twice: the second time as the
  // report of the scroll the first one caused begins, before the page hears of it.
  const memory = page.getByRole("region", { name: "Memory" });
  await landAtNextScroll(memory, 400);
  await grow(memory, 200);
  await expect.poll(() => restOf(page, "Look and sound")).toBeLessThan(1);

  // The student changes something in it: the page is laid out again, and the chapter stays where it
  // is.
  const contrast = page.getByRole("radiogroup", { name: "Contrast" });
  await contrast.getByRole("radio", { name: "High" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "more");
  await contrast.getByRole("radio", { name: "Match this device" }).check();
  await expect(page.locator("html")).not.toHaveAttribute("data-contrast", "more");
  expect(await restOf(page, "Look and sound")).toBeLessThan(1);
});

const meSchema = z.object({
  display_name: z.string().nullable(),
  major: z.object({ name: z.string() }).nullable(),
  role: z.string().nullable(),
  web_search_enabled: z.boolean(),
  auto_resume: z.boolean(),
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
  const { other } = await studied();
  const major = page.getByRole("combobox", { name: "Major" });
  await expect(major).toBeEnabled();
  // Pressed first, as a person does: that brings the field, and the list under it, into view.
  await major.click();
  await major.fill(other.name_en);
  await page.getByRole("option").filter({ hasText: other.name_en }).first().click();
  await page.getByRole("button", { name: "Save" }).click();
  // The backend's own, fixed message for a change of studies (blueprint §5.10), not a plain "Saved".
  await expect(page.locator(".eulen-toast")).toContainText(other.name_en, { timeout: 15_000 });
  const stored = await me(student);
  expect(stored.display_name).toBe("Lina");
  expect(stored.role).toBe("student");
  expect(stored.major?.name).toBe(other.name_en);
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

  // Auto-resume is on for a new account (the founder's default) and turns off here.
  expect((await me(student)).auto_resume).toBe(true);
  const resume = page.getByRole("switch", { name: "Continue when your allowance is back" });
  await expect(resume).toHaveAttribute("aria-checked", "true");
  await resume.click();
  await expect(resume).toHaveAttribute("aria-checked", "false");
  await expect.poll(async () => (await me(student)).auto_resume).toBe(false);

  await page.getByRole("radio", { name: "Busy" }).check();
  await expect.poll(async () => (await me(student)).presence_mode).toBe("busy");
});

const preferencesSchema = z.array(
  z.object({ category: z.string(), in_app: z.boolean(), email: z.boolean() }),
);

async function storedPreference(session: Session, category: string) {
  const all = preferencesSchema.parse(await apiGet(session, "/v1/notifications/preferences"));
  return all.find((each) => each.category === category);
}

/** The ids of the notifications in the student's feed (`GET /v1/notifications`). */
async function feed(session: Session): Promise<string[]> {
  return z
    .array(z.object({ id: z.uuid() }))
    .parse(await apiGet(session, "/v1/notifications"))
    .map((each) => each.id);
}

/** When the student asked to be reminded to study, as the backend keeps it. */
async function storedReminder(session: Session): Promise<string | null> {
  return z
    .object({ study_reminder_time: z.string().nullable() })
    .parse(await apiGet(session, "/v1/me")).study_reminder_time;
}

test("chooses when to be reminded to study, on the free plan, and turns it off again", async ({
  page,
}) => {
  const student = await newStudent();
  await openSettings(page, student);
  // The reminder keeps the account's own clock, which this device's time zone sets first.
  await expect.poll(async () => (await me(student)).timezone).toBe("Africa/Cairo");
  // Nothing to switch on or off until a time is chosen.
  const kind = page.getByRole("group", { name: "Study reminder" });
  await expect(kind).toHaveCount(0);

  await page.getByRole("button", { name: /^Study reminder/ }).click();
  await page.getByRole("listbox", { name: "AM or PM" }).getByRole("option", { name: "PM" }).click();
  await page.getByRole("listbox", { name: "Hour" }).getByRole("option", { name: "7" }).click();
  await expect.poll(() => storedReminder(student)).toMatch(/^19:00/);
  await page.keyboard.press("Escape");
  await expect(kind.getByRole("switch", { name: "In Eulen" })).toBeChecked();

  await page.getByRole("button", { name: "Turn off reminder" }).click();
  await expect.poll(() => storedReminder(student)).toBeNull();
  await expect(kind).toHaveCount(0);
});

test("turns one kind of email off, and the backend keeps it off", async ({ page }) => {
  const student = await newStudent();
  await openSettings(page, student);
  const usage = page
    .getByRole("group", { name: "Usage window" })
    .getByRole("switch", { name: "Email" });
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
  // Idle has no Council: its kind of notification is absent, not greyed (S9).
  await expect(page.getByRole("group", { name: "Council sessions" })).toHaveCount(0);
});

test("turns one kind off in Eulen: the backend stops keeping it for the feed, and only it", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, student.raw);
  // The notification centre's way here: the section is brought into view and its heading focused.
  await page.goto("/settings#notifications");
  const heading = page.getByRole("heading", { name: "Notifications", level: 2 });
  await expect(heading).toBeFocused({ timeout: 30_000 });
  await expect(heading).toBeInViewport();

  const inEulen = page
    .getByRole("group", { name: "Usage window" })
    .getByRole("switch", { name: "In Eulen" });
  await expect(inEulen).toBeChecked();
  await inEulen.click();
  await expect(inEulen).not.toBeChecked();
  await expect
    .poll(async () => (await storedPreference(student, "usage_window"))?.in_app)
    .toBe(false);
  // Email for the same kind is its own switch, and stays on.
  expect((await storedPreference(student, "usage_window"))?.email).toBe(true);

  // Raised through the backend's own deliverer: still recorded (its email is on), but not kept for
  // the feed. Another kind, still on in Eulen, is.
  const hidden = await notify(student, "usage_window");
  const shown = await notify(student, "billing");
  expect(hidden).not.toBeNull();
  expect(shown).not.toBeNull();
  const listed = await feed(student);
  expect(listed).toContain(shown);
  expect(listed).not.toContain(hidden);

  // Turned back on, the next one is kept for the feed again.
  await inEulen.click();
  await expect
    .poll(async () => (await storedPreference(student, "usage_window"))?.in_app)
    .toBe(true);
  const again = await notify(student, "usage_window");
  expect(await feed(student)).toContain(again);
  expect(await wcagViolations(page)).toEqual([]);
});

/** A request to the API as the student, outside the page, answered with `status`. */
async function apiSend(
  session: Session,
  method: "POST" | "PATCH",
  path: string,
  body: unknown,
  status: number,
): Promise<unknown> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  expect(response.status, await response.clone().text()).toBe(status);
  return response.json();
}

const memoriesSchema = z.object({
  memories: z.array(
    z.object({
      id: z.uuid(),
      content: z.string(),
      depends_on: z.string(),
      applies_now: z.boolean(),
      applies_to_every_answer: z.boolean(),
    }),
  ),
  limit: z.number(),
});

const memories = async (session: Session) =>
  memoriesSchema.parse(await apiGet(session, "/v1/memories"));

test("adds, corrects and forgets what Eulen remembers, as the backend stores it", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, student.raw);
  // Its stable address: the part, in view, its heading focused (a part of the Eulen chapter).
  await page.goto("/settings#memory");
  const heading = page.getByRole("heading", { name: "Memory", level: 3 });
  await expect(heading).toBeFocused({ timeout: 30_000 });
  await expect(heading).toBeInViewport();
  await expect(page.getByText(/^Nothing yet\./)).toBeVisible();

  await page
    .getByRole("textbox", { name: "Tell Eulen something to remember" })
    .fill("I prefer worked examples");
  await page.getByRole("switch", { name: "Use in every answer" }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".eulen-memory-content")).toHaveText(["I prefer worked examples"]);
  await expect(page.getByText("Used in every answer")).toBeVisible();
  const [added] = (await memories(student)).memories;
  expect(added?.content).toBe("I prefer worked examples");
  expect(added?.applies_to_every_answer).toBe(true);

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const words = page.getByRole("textbox", { name: "What Eulen remembers" });
  await expect(words).toBeFocused();
  await words.fill("I prefer diagrams to worked examples");
  await page
    .getByRole("region", { name: "Memory" })
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(page.locator(".eulen-memory-content")).toHaveText([
    "I prefer diagrams to worked examples",
  ]);
  // Focus is back where the edit began.
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeFocused();
  await expect
    .poll(async () => (await memories(student)).memories[0]?.content)
    .toBe("I prefer diagrams to worked examples");
  expect(await wcagViolations(page)).toEqual([]);

  await page.getByRole("button", { name: "Forget", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("This can’t be undone.");
  await confirm.getByRole("button", { name: "Forget" }).click();
  await expect(page.getByText(/^Nothing yet\./)).toBeVisible();
  expect((await memories(student)).memories).toEqual([]);
});

test("lists what a move set aside, and brings it back when it is still true", async ({ page }) => {
  const student = await newStudent();
  await apiSend(
    student,
    "POST",
    "/v1/memories",
    { content: "My lab is on Tuesdays", depends_on: "university" },
    201,
  );
  // The student moves: what depended on the university they left is set aside, not deleted.
  const { elsewhere } = await studied();
  await setUp(student, {
    university_id: elsewhere.university.id,
    major_id: elsewhere.major.id,
  });
  expect((await memories(student)).memories[0]?.applies_now).toBe(false);

  await openSettings(page, student);
  const group = page.locator(".eulen-memory-group");
  await expect(group.getByRole("heading", { name: "Not in use now", level: 4 })).toBeVisible();
  await expect(group).toContainText("My lab is on Tuesdays");
  await expect(group).toContainText("From when you were at");
  await group.getByRole("button", { name: "Still true of me" }).click();
  await expect(page.getByRole("heading", { name: "Not in use now" })).toHaveCount(0);
  await expect
    .poll(async () => (await memories(student)).memories[0])
    .toMatchObject({ depends_on: "general", applies_now: true });
});

test("says memory is full at the backend's limit, before anything more is typed", async ({
  page,
}) => {
  const student = await newStudent();
  const { limit } = await memories(student);
  await remember(student, limit - 1);
  await openSettings(page, student);
  await page
    .getByRole("textbox", { name: "Tell Eulen something to remember" })
    .fill("The last one there is room for");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const full = page.getByText(/^Memory is full\. Eulen keeps up to 200 things about you\./);
  await expect(full).toBeVisible();
  // The form gave way to the reason, and focus went with it.
  await expect(full).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Tell Eulen something to remember" })).toHaveCount(
    0,
  );
  expect((await memories(student)).memories).toHaveLength(limit);
  // The backend refuses one more as well (`409 memory_full`), with nothing given up for it.
  await apiSend(student, "POST", "/v1/memories", { content: "One more" }, 409);
  expect((await memories(student)).memories).toHaveLength(limit);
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
