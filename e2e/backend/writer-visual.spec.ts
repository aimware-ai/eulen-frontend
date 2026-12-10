/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, newStudent, putOnPlan, type Session } from "./backend";

/**
 * The Writer's visual matrix against a real eulen-backend (32-writer.md §13; the `visual-qa` matrix of
 * `CLAUDE.md` §9): the documents, a document with Arabic and English text, Eulen's suggestion under
 * review and the history, in light and dark, increased contrast and forced colors, English and Arabic,
 * at 1280, 390 and 320 px with 200% text. Each view is scanned for WCAG 2.2 AA failures and attached as
 * a screenshot to the report, where the PR's evidence comes from.
 */

interface Look {
  name: string;
  language: "en" | "ar";
  appearance: "light" | "dark";
  contrast?: "more";
  width: number;
  /** Text at twice its size (WCAG 1.4.4), as the browser's text zoom does. */
  bigText?: boolean;
  forcedColors?: boolean;
}

const LOOKS: readonly Look[] = [
  { name: "en-light-1280", language: "en", appearance: "light", width: 1280 },
  { name: "ar-light-1280", language: "ar", appearance: "light", width: 1280 },
  { name: "en-dark-1280", language: "en", appearance: "dark", width: 1280 },
  { name: "ar-dark-390", language: "ar", appearance: "dark", width: 390 },
  { name: "en-more-1024", language: "en", appearance: "light", contrast: "more", width: 1024 },
  { name: "ar-big-320", language: "ar", appearance: "light", width: 320, bigText: true },
  { name: "en-forced-1024", language: "en", appearance: "light", width: 1024, forcedColors: true },
];

async function setLanguage(session: Session, language: "en" | "ar") {
  const response = await fetch(`${API}/v1/me/preferences`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({ preferred_language: language }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
}

async function writeDocument(session: Session, title: string) {
  const response = await fetch(`${API}/v1/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: "doc",
      title,
      content: {
        blocks: [
          { type: "heading", level: 1, text: "البناء الضوئي" },
          {
            type: "paragraph",
            runs: [
              { text: "تحوّل النباتات الضوء إلى " },
              { text: "طاقة كيميائية", bold: true },
              { text: " (chemical energy) في البلاستيدات الخضراء." },
            ],
          },
          {
            type: "paragraph",
            runs: [
              { text: "Light reactions happen in the " },
              { text: "thylakoid membrane", italic: true },
              { text: "; see " },
              { text: "the course notes", link: "https://example.org/notes" },
              { text: "." },
            ],
          },
          { type: "heading", level: 2, text: "Inputs" },
          { type: "bullet_list", items: [[{ text: "الماء" }], [{ text: "Carbon dioxide" }]] },
          {
            type: "numbered_list",
            items: [[{ text: "Light is absorbed." }], [{ text: "Water is split." }]],
          },
        ],
      },
    }),
  });
  expect(response.status, await response.clone().text()).toBe(201);
  return z.object({ id: z.uuid() }).parse(await response.json()).id;
}

async function look(page: Page, session: Session, at: Look) {
  await page.setViewportSize({ width: at.width, height: 900 });
  if (at.forcedColors === true) await page.emulateMedia({ forcedColors: "active" });
  await page.addInitScript(
    ({ raw, appearance, contrast }) => {
      window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
      window.localStorage.setItem("eulen.appearance", appearance);
      window.localStorage.setItem("eulen.contrast", contrast);
    },
    { raw: session.raw, appearance: at.appearance, contrast: at.contrast ?? "standard" },
  );
}

async function shoot(page: Page, name: string, bigText: boolean, forced = false) {
  if (bigText) {
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  }
  await page.waitForTimeout(400);
  const path = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true });
  await test.info().attach(name, { path, contentType: "image/png" });
  // Text at 200% still reflows: nothing scrolls sideways at 320 px (WCAG 1.4.10).
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(1);
  // In forced colors the browser paints the system's colors, and axe reads the author's (a primary
  // button's light text on its ink, against the white the system put behind it): contrast is the
  // system's there, checked in the screenshot; every other look scans it.
  expect(await wcagViolations(page, forced ? ["color-contrast"] : []), name).toEqual([]);
}

for (const at of LOOKS) {
  test(`the Writer looks right: ${at.name}`, async ({ page, browserName }) => {
    test.skip(at.forcedColors === true && browserName !== "chromium", "forced colors: Chromium");
    await guardFirefoxAriaReflection(page, browserName);
    const student = await newStudent();
    await putOnPlan(student, "plus");
    await setLanguage(student, at.language);
    const id = await writeDocument(
      student,
      at.language === "ar" ? "ملاحظات الأحياء" : "Biology notes",
    );
    await look(page, student, at);
    const big = at.bigText === true;

    await page.goto("/writer");
    await expect(
      page.getByRole("list", { name: at.language === "ar" ? "مستنداتك" : "Your documents" }),
    ).toContainText(at.language === "ar" ? "ملاحظات" : "Biology");
    await shoot(page, `${at.name}-list`, big, at.forcedColors === true);

    await page.goto(`/writer/${id}`);
    const editor = page.getByRole("textbox", {
      name: at.language === "ar" ? "نص المستند" : "Document text",
    });
    await expect(editor).toContainText("Carbon dioxide");
    await shoot(page, `${at.name}-document`, big, at.forcedColors === true);

    await page
      .getByRole("button", { name: at.language === "ar" ? "اطلب من Eulen" : "Ask Eulen" })
      .click();
    await shoot(page, `${at.name}-ask`, big, at.forcedColors === true);
    await page
      .getByRole("textbox", {
        name: at.language === "ar" ? "ما الذي ينبغي تغييره؟" : "What should change?",
      })
      .fill(at.language === "ar" ? "اجعله أوضح" : "Make it clearer");
    await page
      .getByRole("radio", { name: at.language === "ar" ? "المستند كله" : "The whole document" })
      .check();
    await page
      .getByRole("button", { name: at.language === "ar" ? "اطلب" : "Ask", exact: true })
      .click();
    const review = page.getByRole("region", {
      name: at.language === "ar" ? "اقتراح Eulen" : "Eulen’s suggestion",
    });
    await expect(review).toBeVisible({ timeout: 30_000 });
    await shoot(page, `${at.name}-review`, big, at.forcedColors === true);
    await review
      .getByRole("button", { name: at.language === "ar" ? "اقبل الكل" : "Accept all" })
      .click();
    await review
      .getByRole("button", { name: at.language === "ar" ? "أنهِ المراجعة" : "Finish review" })
      .click();
    await expect(review).toBeHidden({ timeout: 15_000 });

    await page.getByRole("button", { name: at.language === "ar" ? "السجلّ" : "History" }).click();
    await expect(
      page.getByRole("list", { name: at.language === "ar" ? "النسخ" : "Versions" }),
    ).toBeVisible();
    await shoot(page, `${at.name}-history`, big, at.forcedColors === true);
  });
}
