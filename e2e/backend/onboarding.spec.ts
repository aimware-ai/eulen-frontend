/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, type Session } from "./backend";
import { look, LOOKS, setLanguage, shoot } from "./writer-looks";

/**
 * The rest of onboarding (20-chat.md §16, N5–N10; blueprint §9.2–§9.4) against a real eulen-backend: the
 * studies nudge's whole form, saved to the profile, and the line under the composer that names what the
 * student declared, with its way to Settings, in both languages; then the visual matrix of both.
 */

const meSchema = z.object({
  display_name: z.string().nullable(),
  role: z.string().nullable(),
  residence: z.string().nullable(),
  university: z.object({ name: z.string() }).nullable(),
  major: z.object({ name: z.string() }).nullable(),
});

const me = async (session: Session) => meSchema.parse(await apiGet(session, "/v1/me"));

async function setProfile(session: Session, change: Record<string, string>) {
  const response = await fetch(`${API}/v1/me/profile`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    body: JSON.stringify(change),
  });
  expect(response.status, await response.clone().text()).toBe(200);
}

async function openApp(page: Page, session: Session, path = "/"): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const line = (page: Page) => page.locator(".eulen-studies-line");

test("the nudge's steps save the profile as they go, and the line under the composer names the studies", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const nonce = randomUUID().slice(0, 8);
  await openApp(page, student);
  await expect(
    page.getByText("Tell me what you’re studying and I’ll get sharper about it."),
  ).toBeVisible({ timeout: 30_000 });
  // Nothing declared: no line, never an empty or invented one.
  await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
  await expect(line(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByRole("textbox", { name: "University" })).toBeFocused();
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  await page.getByRole("textbox", { name: "University" }).fill(`Test University ${nonce}`);
  await page.getByRole("textbox", { name: "Major" }).fill("Chemistry");
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  await page.getByRole("radio", { name: "To teach" }).check();
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toBeFocused();
  await page.getByRole("textbox", { name: "Name" }).fill("Lina");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("textbox", { name: "Where you live" })).toBeFocused();
  await page.getByRole("textbox", { name: "Where you live" }).fill("Amman");
  await page.getByRole("button", { name: "Done" }).click();

  const studies = page.getByRole("region", { name: "Your studies" });
  await expect(studies.getByRole("status")).toBeFocused();
  await expect
    .poll(async () => {
      const stored = await me(student);
      return [
        stored.university?.name,
        stored.major?.name,
        stored.role,
        stored.display_name,
        stored.residence,
      ];
    })
    .toEqual([`Test University ${nonce}`, "Chemistry", "teacher", "Lina", "Amman"]);

  // The line names what the backend now holds, at once, with the way to change it.
  await expect(line(page)).toHaveText(
    `I’m keeping in mind: Chemistry at Test University ${nonce}Change`,
  );
  expect(await wcagViolations(page)).toEqual([]);
  await line(page).getByRole("link", { name: "Change" }).click();
  await expect(page).toHaveURL(/\/settings#profile$/);
  await expect(page.getByRole("heading", { name: "Profile", level: 2 })).toBeFocused();

  // Changed in Settings, the line follows.
  await page.getByLabel("Major").fill("Physics");
  await page.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await me(student)).major?.name).toBe("Physics");
  await page.getByRole("navigation").getByRole("link", { name: "New chat" }).click();
  await expect(line(page)).toHaveText(
    `I’m keeping in mind: Physics at Test University ${nonce}Change`,
  );
});

test("in Arabic, right to left: the steps, a name in either script, and the line", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await setLanguage(student, "ar");
  await setProfile(student, { major: "Mechanical Engineering" });
  await openApp(page, student);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  // Only the major is declared: the line names it alone, and the nudge still asks for the university.
  await expect(line(page)).toHaveText("أضع في اعتباري: Mechanical Engineeringتغيير", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "أضِفه" }).click();
  await expect(page.getByRole("textbox", { name: "التخصص" })).toHaveValue("Mechanical Engineering");
  await page.getByRole("textbox", { name: "الجامعة" }).fill("جامعة العلوم والتكنولوجيا");
  await expect(page.getByText("الخطوة ١ من ٤")).toBeVisible();
  await page.getByRole("button", { name: "التالي" }).click();
  await expect(page.getByRole("radiogroup", { name: "تستخدم Eulen" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await page.getByRole("button", { name: "ليس الآن" }).click();
  await expect(page.getByRole("region", { name: "دراستك" }).getByRole("status")).toBeFocused();
  await expect(line(page)).toHaveText(
    "أضع في اعتباري: Mechanical Engineering في جامعة العلوم والتكنولوجياتغيير",
  );
  // Each name keeps its own direction inside the Arabic sentence.
  await expect(line(page).locator("bdi")).toHaveText([
    "Mechanical Engineering",
    "جامعة العلوم والتكنولوجيا",
  ]);
  expect(await wcagViolations(page)).toEqual([]);
});

for (const at of LOOKS) {
  test(`onboarding looks right: ${at.name}`, async ({ page, browserName }) => {
    test.skip(at.forcedColors === true && browserName !== "chromium", "forced colors: Chromium");
    await guardFirefoxAriaReflection(page, browserName);
    const ar = at.language === "ar";
    const student = await newStudent();
    await setLanguage(student, at.language);
    await setProfile(student, {
      major: ar ? "الهندسة الميكانيكية" : "Mechanical Engineering",
      display_name: ar ? "لينا" : "Lina",
    });
    await look(page, student, at);
    const big = at.bigText === true;
    const forced = at.forcedColors === true;

    await page.goto("/");
    await expect(line(page)).toBeVisible({ timeout: 30_000 });
    await shoot(page, `${at.name}-offer`, big, forced);

    await page.getByRole("button", { name: ar ? "أضِفه" : "Add it" }).click();
    await page
      .getByRole("textbox", { name: ar ? "الجامعة" : "University" })
      .fill(ar ? "University of Jordan" : "جامعة العلوم والتكنولوجيا");
    await shoot(page, `${at.name}-form`, big, forced);
    await page.getByRole("button", { name: ar ? "التالي" : "Next" }).click();
    await expect(page.getByRole("radiogroup")).toBeVisible();
    await shoot(page, `${at.name}-step-2`, big, forced);
    await page.getByRole("button", { name: ar ? "ليس الآن" : "Not now" }).click();
    await expect(
      page.getByRole("region", { name: ar ? "دراستك" : "Your studies" }).getByRole("status"),
    ).toBeVisible();
    await expect(line(page)).toContainText(ar ? "University of Jordan" : "جامعة العلوم");
    await shoot(page, `${at.name}-saved`, big, forced);
  });
}
