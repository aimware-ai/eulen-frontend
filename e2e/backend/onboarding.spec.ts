/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  apiGet,
  newAccount,
  newStudent,
  type Session,
  studied,
  unconsentedAccount,
} from "./backend";
import { apiCall } from "./billing";
import { look, LOOKS, setLanguage, shoot } from "./writer-looks";

/**
 * Setup (47-setup.md) against a real eulen-backend and the catalogue it carries: what each role is
 * asked, saved whole to the profile, and what the workspace then is for them; the line under the
 * composer that names what Eulen keeps in mind, with its way to Settings; then setup's visual matrix.
 */

const meSchema = z.object({
  display_name: z.string().nullable(),
  role: z.string().nullable(),
  country: z.string().nullable(),
  university: z.object({ id: z.uuid() }).nullable(),
  major: z.object({ id: z.uuid() }).nullable(),
  academic_year: z.number().nullable(),
  university_unlisted: z.boolean(),
  profile_missing: z.array(z.string()),
});

const me = async (session: Session) => meSchema.parse(await apiGet(session, "/v1/me"));

async function openApp(page: Page, session: Session, path = "/"): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const line = (page: Page) => page.locator(".eulen-studies-line");
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

async function pick(page: Page, field: string, name: string): Promise<void> {
  const input = page.getByRole("combobox", { name: field });
  await expect(input).toBeEnabled();
  await input.fill(name);
  await page.getByRole("option").filter({ hasText: name }).first().click();
  await expect(input).toHaveValue(name);
}

/** The questions everyone is asked, in English, up to the role. */
async function upToRole(page: Page, role: string): Promise<void> {
  await expect(title(page)).toHaveText("Where do you study or work?", { timeout: 30_000 });
  await page.getByRole("radio", { name: "Jordan" }).check();
  await press(page, "Continue");
  await expect(title(page)).toHaveText("Which language should I show?");
  await press(page, "Continue");
  await expect(title(page)).toHaveText("Light or dark?");
  await press(page, "Continue");
  await page.getByRole("textbox", { name: "Name or nickname" }).fill("Lina");
  await press(page, "Continue");
  await page.getByRole("radio", { name: role }).check();
  await press(page, "Continue");
}

test("nothing can be made until the texts are accepted, then setup follows", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const person = await unconsentedAccount();
  const refused = await apiCall(person, "PATCH", "/v1/me/profile", {
    body: { display_name: "Lina" },
  });
  expect(refused.status).toBe(403);
  expect(await refused.json()).toMatchObject({ error: { code: "consent_required" } });
  const outdated = await apiCall(person, "POST", "/v1/me/consent", {
    body: {
      version: "2020-01-01",
      language: "en",
      terms: true,
      privacy_policy: true,
      processing_abroad: true,
      adult: true,
    },
  });
  expect(outdated.status).toBe(409);
  expect(await outdated.json()).toMatchObject({ error: { code: "consent_version_outdated" } });
  await openApp(page, person);
  await expect(title(page)).toHaveText("Before we start", { timeout: 30_000 });
  expect(await wcagViolations(page)).toEqual([]);
  await press(page, "Agree and continue");
  await expect(page.getByText("Tick this to continue.")).toHaveCount(3);
  for (const box of await page.getByRole("checkbox").all()) await box.click();
  await press(page, "Agree and continue");
  await expect(title(page)).toHaveText("Where do you study or work?");
  const { consent } = z
    .object({
      consent: z.object({
        required: z.boolean(),
        version: z.string(),
        accepted_version: z.string().nullable(),
        accepted_at: z.string().nullable(),
      }),
    })
    .parse(await apiGet(person, "/v1/me"));
  expect(consent.required).toBe(false);
  expect(consent.accepted_at).not.toBeNull();
  expect(consent.accepted_version).toBe(consent.version);
});

test("a student is asked for their studies, and the workspace opens on them", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const { university, major, other } = await studied();
  const student = await newAccount();
  await openApp(page, student);
  await upToRole(page, "Student");

  await expect(title(page)).toHaveText("Where do you study?");
  await expect(title(page)).toBeFocused();
  // Required of a student: it says so, and stays.
  await press(page, "Continue");
  await expect(page.getByText("Choose your university to continue.")).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await pick(page, "University", university.name_en);
  await press(page, "Continue");
  await pick(page, "Major", major.name_en);
  await press(page, "Continue");
  await page.getByRole("radio", { name: "Second year" }).check();
  expect(await wcagViolations(page)).toEqual([]);
  await press(page, "Finish");

  await expect(title(page)).toHaveText("New chat");
  expect(await me(student)).toEqual({
    display_name: "Lina",
    role: "student",
    country: "JO",
    university: { id: university.id },
    major: { id: major.id },
    academic_year: 2,
    university_unlisted: false,
    profile_missing: [],
  });
  // The line names what the backend now holds, with the way to change it.
  await expect(line(page)).toContainText(`${major.name_en} at ${university.name_en}`);
  await line(page).getByRole("link", { name: "Change" }).click();
  await expect(page).toHaveURL(/\/settings#profile$/);
  await expect(page.getByRole("heading", { name: "Profile", level: 2 })).toBeFocused();

  // Changed in Settings, the line follows.
  await pick(page, "Major", other.name_en);
  await press(page, "Save");
  await expect.poll(async () => (await me(student)).major?.id).toBe(other.id);
  await page.getByRole("navigation").getByRole("link", { name: "New chat" }).click();
  await expect(line(page)).toContainText(`${other.name_en} at ${university.name_en}`);

  // Asked once: another visit opens on the workspace.
  await page.reload();
  await expect(title(page)).toHaveText("New chat");
});

test("a student whose university is not listed says so, and Courses offers search", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newAccount();
  await openApp(page, student);
  await upToRole(page, "Student");
  await expect(title(page)).toHaveText("Where do you study?");
  await page.getByRole("checkbox", { name: /My university isn’t listed/ }).check();
  await expect(page.getByRole("combobox", { name: "University" })).toBeDisabled();
  expect(await wcagViolations(page)).toEqual([]);
  await press(page, "Continue");
  // No major: a university that is not listed has none to pick from.
  await expect(title(page)).toHaveText("Which year are you in?");
  await page.getByRole("radio", { name: "Third year" }).check();
  await press(page, "Finish");

  await expect(title(page)).toHaveText("New chat");
  expect(await me(student)).toEqual({
    display_name: "Lina",
    role: "student",
    country: "JO",
    university: null,
    major: null,
    academic_year: 3,
    university_unlisted: true,
    profile_missing: [],
  });
  await page.getByRole("navigation").getByRole("link", { name: "Courses" }).click();
  await expect(
    page.getByRole("heading", { name: "Your university’s plan isn’t here" }),
  ).toBeVisible();
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("a researcher may skip the university, and Courses is not theirs", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const researcher = await newAccount();
  await openApp(page, researcher);
  await upToRole(page, "Researcher");
  await expect(title(page)).toHaveText("Are you at a university?");
  await press(page, "Skip and finish");
  await expect(title(page)).toHaveText("New chat");
  expect(await me(researcher)).toMatchObject({
    role: "researcher",
    university: null,
    major: null,
    academic_year: null,
    profile_missing: [],
  });
  const rail = page.getByRole("navigation");
  await expect(rail.getByRole("link", { name: "Library" })).toBeVisible();
  await expect(rail.getByRole("link", { name: "Courses" })).toHaveCount(0);
  await page.goto("/courses");
  await expect(page).toHaveURL(/\/$/);
});

test("in Arabic, right to left: a lecturer is asked where they teach, and no major", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const { university } = await studied();
  const lecturer = await newAccount();
  await setLanguage(lecturer, "ar");
  await openApp(page, lecturer);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(title(page)).toHaveText("أين تدرس أو تعمل؟", { timeout: 30_000 });
  await page.getByRole("radio", { name: "الأردن" }).check();
  for (let step = 0; step < 3; step += 1) await press(page, "متابعة");
  await press(page, "تخطَّ");
  await page.getByRole("radio", { name: "مُحاضر" }).check();
  await expect(page.getByText("الخطوة ٥ من ٦")).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await press(page, "متابعة");
  await expect(title(page)).toHaveText("أين تدرّس؟");
  await pick(page, "الجامعة", university.name_ar);
  await press(page, "إنهاء");
  await expect(line(page)).toContainText(university.name_ar);
  expect(await me(lecturer)).toMatchObject({
    role: "lecturer",
    university: { id: university.id },
    major: null,
    academic_year: null,
    profile_missing: [],
  });
});

test("a finished profile is never asked again", async ({ page }) => {
  await openApp(page, await newStudent());
  await expect(title(page)).toHaveText("New chat", { timeout: 30_000 });
});

for (const at of LOOKS) {
  test(`setup looks right: ${at.name}`, async ({ page, browserName }) => {
    test.skip(at.forcedColors === true && browserName !== "chromium", "forced colors: Chromium");
    await guardFirefoxAriaReflection(page, browserName);
    const ar = at.language === "ar";
    const student = await newAccount();
    await setLanguage(student, at.language);
    await look(page, student, at);
    const big = at.bigText === true;
    const forced = at.forcedColors === true;
    const on = ar ? "متابعة" : "Continue";

    await page.goto("/");
    await page.getByRole("radio", { name: ar ? "الأردن" : "Jordan" }).check({ timeout: 30_000 });
    await shoot(page, `${at.name}-country`, big, forced);
    for (let step = 0; step < 3; step += 1) await press(page, on);
    await press(page, ar ? "تخطَّ" : "Skip");
    await page.getByRole("radio", { name: ar ? "طالب" : "Student" }).check();
    await shoot(page, `${at.name}-role`, big, forced);
    await press(page, on);
    await page.getByRole("combobox").click();
    await expect(page.getByRole("option").first()).toBeVisible();
    // The open list, as evidence. It is scanned closed: while it is open, Base UI hides the rest of
    // the page from assistive technology, its skip link included (components/Combobox.md).
    const list = test.info().outputPath(`${at.name}-universities-open.png`);
    await page.screenshot({ path: list, fullPage: true });
    await test
      .info()
      .attach(`${at.name}-universities-open`, { path: list, contentType: "image/png" });
    await page.getByRole("option").first().click();
    await shoot(page, `${at.name}-university`, big, forced);
  });
}
