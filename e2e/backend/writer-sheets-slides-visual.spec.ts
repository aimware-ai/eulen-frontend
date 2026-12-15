/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection } from "../axe";
import { API, newStudent, putOnPlan, type Session } from "./backend";
import { look, type Look, LOOKS, setLanguage, shoot } from "./writer-looks";

/**
 * The spreadsheet's and the slides' visual matrix against a real eulen-backend (32-writer.md §14; the
 * `visual-qa` matrix of `CLAUDE.md` §9), in every look of `writer-looks.ts`: the list with the three
 * ways to start, a spreadsheet with English, Arabic, numbers and formulas calculated (a number, a date,
 * text, a comparison and an error explained under the bar) and one not calculated here, its suggestion
 * under review,
 * a deck in both languages, and its suggestion under review. Each view is scanned for WCAG 2.2 AA
 * failures and attached as a screenshot to the report. The Writer has no motion of its own (32 §7), so
 * reduced motion changes nothing to see here.
 */

async function create(session: Session, body: unknown): Promise<string> {
  const response = await fetch(`${API}/v1/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  expect(response.status, await response.clone().text()).toBe(201);
  return z.object({ id: z.uuid() }).parse(await response.json()).id;
}

const SHEET = {
  kind: "sheet",
  title: "Lab results",
  content: {
    sheets: [
      {
        name: "Data",
        cells: {
          A1: { value: "Sample" },
          B1: { value: "Mass (g)" },
          C1: { value: "ملاحظة" },
          A2: { value: "Leaf" },
          B2: { value: 3.5 },
          C2: { value: "ورقة خضراء" },
          A3: { value: "Root" },
          B3: { value: 12 },
          C3: { value: true },
          A4: { value: "Total" },
          B4: { formula: "SUM(B2:B3)" },
          C4: { formula: "B3>10" },
          A5: { value: "Per gram" },
          B5: { formula: "B4/0" },
          A6: { value: "Measured" },
          B6: { formula: "DATE(2026,12,11)" },
          A7: { value: "Label" },
          B7: { formula: '"Total: "&B4' },
          A8: { value: "Value" },
          B8: { formula: "NPV(0.1,B2:B3)" },
        },
      },
      { name: "ملخص", cells: {} },
    ],
  },
};

const SLIDES = {
  kind: "slides",
  title: "Photosynthesis",
  content: {
    slides: [
      {
        title: "Photosynthesis",
        bullets: ["Light is absorbed", "Water is split (H₂O)"],
        notes: "Start with a leaf.",
      },
      {
        title: "عملية البناء الضوئي",
        bullets: ["تمتص البلاستيدات الضوء", "ينتج الأكسجين (O₂)"],
      },
    ],
  },
};

/** Asks Eulen about the whole of what is open, and waits for the review. */
async function askAboutTheWhole(page: Page, at: Look, whole: string) {
  const ar = at.language === "ar";
  await page.getByRole("button", { name: ar ? "اطلب من Eulen" : "Ask Eulen" }).click();
  await page
    .getByRole("textbox", { name: ar ? "ما الذي ينبغي تغييره؟" : "What should change?" })
    .fill(ar ? "اجعله أوضح" : "Make it clearer");
  await page.getByRole("radio", { name: whole }).check();
  await page.getByRole("button", { name: ar ? "اطلب" : "Ask", exact: true }).click();
  const review = page.getByRole("region", { name: ar ? "اقتراح Eulen" : "Eulen’s suggestion" });
  await expect(review).toBeVisible({ timeout: 30_000 });
}

for (const at of LOOKS) {
  test(`spreadsheets and slides look right: ${at.name}`, async ({ page, browserName }) => {
    test.skip(at.forcedColors === true && browserName !== "chromium", "forced colors: Chromium");
    await guardFirefoxAriaReflection(page, browserName);
    const ar = at.language === "ar";
    const forced = at.forcedColors === true;
    const big = at.bigText === true;
    const student = await newStudent();
    await putOnPlan(student, "plus");
    await setLanguage(student, at.language);
    const sheet = await create(student, SHEET);
    const deck = await create(student, SLIDES);
    await look(page, student, at);

    await page.goto("/writer");
    await expect(
      page.getByRole("list", { name: ar ? "مستنداتك" : "Your documents" }),
    ).toContainText("Lab results");
    await shoot(page, `${at.name}-list-kinds`, big, forced);

    await page.goto(`/writer/${sheet}`);
    // Results in their cells, in the interface's digits; an error's code, with what it means under the
    // bar when its cell is chosen.
    await expect(page.locator('[data-cell="B4"]')).toContainText(ar ? "١٥٫٥" : "15.5");
    await expect(page.locator('[data-cell="B5"]')).toContainText("#DIV/0!");
    await page.locator('[data-cell="B5"]').click();
    await expect(
      page.getByText(
        ar
          ? "تقسم هذه الصيغة، أو خلية تستخدمها، على صفر."
          : "This formula, or a cell it uses, divides by zero.",
        {
          exact: true,
        },
      ),
    ).toBeVisible();
    await shoot(page, `${at.name}-sheet`, big, forced);
    // A formula not calculated here is shown as written, and the bar says where it is calculated.
    await expect(page.locator('[data-cell="B8"]')).toHaveText(
      `${ar ? "صيغة" : "Formula"} =NPV(0.1,B2:B3)`,
    );
    await page.locator('[data-cell="B8"]').click();
    await shoot(page, `${at.name}-sheet-not-calculated`, big, forced);
    if (big) {
      await page.getByRole("grid").scrollIntoViewIfNeeded();
      await shoot(page, `${at.name}-sheet-lower`, big, forced);
    }
    await askAboutTheWhole(page, at, ar ? "جدول البيانات كله" : "The whole spreadsheet");
    await shoot(page, `${at.name}-sheet-review`, big, forced);

    await page.goto(`/writer/${deck}`);
    await expect(
      page.getByRole("textbox", { name: ar ? "عنوان الشريحة" : "Slide title" }),
    ).toHaveValue("Photosynthesis");
    await shoot(page, `${at.name}-slides`, big, forced);
    if (big) {
      // The app's column scrolls inside its frame, so a page's screenshot is its first screenful: at
      // 200% text the slide and its notes are below it, and are seen scrolled into view.
      await page
        .getByRole("textbox", { name: ar ? "ملاحظات المتحدث" : "Speaker notes" })
        .scrollIntoViewIfNeeded();
      await shoot(page, `${at.name}-slides-lower`, big, forced);
    }
    await askAboutTheWhole(page, at, ar ? "الشرائح كلها" : "All the slides");
    await shoot(page, `${at.name}-slides-review`, big, forced);
  });
}

test("a plan without spreadsheets and slides shows them locked", async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const at = LOOKS[0];
  if (at === undefined) throw new Error("no look");
  await look(page, student, at);
  await page.goto("/writer");
  const locked = page.getByRole("button", { name: "New spreadsheet, not in your plan" });
  await locked.click();
  await expect(page.getByRole("link", { name: "See plans" })).toBeVisible();
  await shoot(page, "en-light-1440-list-locked", false);
});
