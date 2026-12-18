/// <reference lib="dom" />
import { expect, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection } from "../axe";
import { API, newStudent, putOnPlan, type Session } from "./backend";
import { look, LOOKS, setLanguage, shoot } from "./writer-looks";

/**
 * The Writer's visual matrix for the documents and a document in its workspace against a real eulen-backend
 * (32-writer.md §13, 37-writer-document-workspace.md §10; the `visual-qa` matrix of `CLAUDE.md` §9): the
 * documents' list, a document with
 * Arabic and English text, the outline, asking Eulen, Eulen's suggestion under review and the history,
 * in light and dark, increased contrast and forced colors, English and Arabic, at 1440, 1024, 390 and
 * 320 px with 200% text, and with reduced motion. Each view is scanned for WCAG 2.2 AA failures and
 * attached as a screenshot to the report, where the review's evidence comes from.
 */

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

/** A box's top edge; a missing box compares equal to nothing. */
const top = (box: { y: number } | null) => box?.y ?? Number.NaN;

for (const at of LOOKS) {
  test(`the Writer looks right: ${at.name}`, async ({ page, browserName }) => {
    test.skip(at.forcedColors === true && browserName !== "chromium", "forced colors: Chromium");
    // Six views, each scanned and photographed, with a suggestion asked for and reviewed between them:
    // more than one test's time on a slow runner, most of all in WebKit.
    test.slow();
    await guardFirefoxAriaReflection(page, browserName);
    const ar = at.language === "ar";
    const student = await newStudent();
    await putOnPlan(student, "plus");
    await setLanguage(student, at.language);
    const id = await writeDocument(student, ar ? "ملاحظات الأحياء" : "Biology notes");
    await look(page, student, at);
    const big = at.bigText === true;
    const forced = at.forcedColors === true;

    await page.goto("/writer");
    await expect(
      page.getByRole("list", { name: ar ? "مستنداتك" : "Your documents" }),
    ).toContainText(ar ? "ملاحظات" : "Biology");
    await shoot(page, `${at.name}-list`, big, forced);

    await page.goto(`/writer/${id}`);
    const editor = page.getByRole("textbox", { name: ar ? "نص المستند" : "Document text" });
    await expect(editor).toContainText("Carbon dioxide");
    // The title heads the page from the workspace's bar, and the words are counted as written.
    await expect(page.getByRole("banner").getByRole("heading", { level: 1 })).toHaveText(
      ar ? "ملاحظات الأحياء" : "Biology notes",
    );
    const strip = page.getByRole("region", {
      name: ar ? "عن هذا المستند" : "About this document",
    });
    await expect(strip).toContainText(ar ? "كلمة" : "words");
    await shoot(page, `${at.name}-document`, big, forced);

    // Beside the rail, the strip under the page and the rail's account block start on one line. The
    // Writer opens with the rail collapsed, so it is opened for the check, once in each language.
    const openRail = page.getByRole("button", { name: ar ? "فتح الشريط الجانبي" : "Open sidebar" });
    if (at.width === 1440 && at.appearance === "light" && (await openRail.isVisible())) {
      await openRail.click();
      const account = page.locator(".eulen-workspace-rail .eulen-rail-account");
      await expect(account).toBeVisible();
      // One line to a fraction of a pixel: since the spacing scale is fractional (7.2 px steps), Chromium
      // and WebKit round the two blocks' heights to 1/64 px differently, both painting on one device pixel.
      await expect
        .poll(async () => top(await strip.boundingBox()) - top(await account.boundingBox()))
        .toBeCloseTo(0, 1);
      await page
        .getByRole("button", { name: ar ? "إغلاق الشريط الجانبي" : "Close sidebar" })
        .click();
      await expect(account).toBeHidden();
    }

    // The outline leads to a heading: beside the page where there is room, in a sheet where not.
    const outlineButton = page.getByRole("button", {
      name: ar ? "المخطط" : "Outline",
      exact: true,
    });
    // Beside the page it is a navigation landmark; as a sheet, a dialog of the same name.
    const outline = page
      .getByRole("navigation", { name: ar ? "المخطط" : "Outline" })
      .or(page.getByRole("dialog", { name: ar ? "المخطط" : "Outline" }));
    // Open beside the page it shows at once; as a sheet it is opened, by the keyboard: choosing a
    // heading there must leave the cursor in the text, not hand focus back to the button.
    // Asked again until it shows: at a width right on the outline's threshold, the layout may settle
    // between reading the button's state and looking for the list.
    await expect(async () => {
      if ((await outlineButton.getAttribute("aria-pressed")) !== "true") {
        await outlineButton.focus();
        await page.keyboard.press("Enter");
      }
      await expect(outline.getByRole("button", { name: "Inputs" })).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await shoot(page, `${at.name}-outline`, big, forced);
    const bySheet = await page.getByRole("dialog", { name: ar ? "المخطط" : "Outline" }).isVisible();
    if (bySheet) {
      await outline.getByRole("button", { name: "Inputs" }).focus();
      await page.keyboard.press("Enter");
      await expect(outline).toBeHidden();
    } else {
      await outline.getByRole("button", { name: "Inputs" }).click();
    }
    await expect(editor).toBeFocused();

    // A text style chosen from the menu is applied where the cursor is, and typing goes on in the
    // text. Once in each language: the menu is the same at every width and appearance.
    if (at.width === 1440 && at.appearance === "light") {
      await page.getByRole("combobox", { name: ar ? "نمط النص" : "Text style" }).click();
      await page.getByRole("option", { name: ar ? "عنوان ٣" : "Heading 3" }).click();
      await expect(editor.getByRole("heading", { level: 3, name: "Inputs" })).toBeVisible();
      await expect(editor).toBeFocused();
      await page.getByRole("combobox", { name: ar ? "نمط النص" : "Text style" }).click();
      await page.getByRole("option", { name: ar ? "عنوان ٢" : "Heading 2" }).click();
      await expect(editor.getByRole("heading", { level: 2, name: "Inputs" })).toBeVisible();
    }

    await page.getByRole("button", { name: ar ? "اطلب من Eulen" : "Ask Eulen" }).click();
    await shoot(page, `${at.name}-ask`, big, forced);
    await page
      .getByRole("textbox", { name: ar ? "ما الذي ينبغي تغييره؟" : "What should change?" })
      .fill(ar ? "اجعله أوضح" : "Make it clearer");
    await page.getByRole("radio", { name: ar ? "المستند كله" : "The whole document" }).check();
    await page.getByRole("button", { name: ar ? "اطلب" : "Ask", exact: true }).click();
    const review = page.getByRole("region", { name: ar ? "اقتراح Eulen" : "Eulen’s suggestion" });
    await expect(review).toBeVisible({ timeout: 30_000 });
    await shoot(page, `${at.name}-review`, big, forced);
    await review.getByRole("button", { name: ar ? "اقبل الكل" : "Accept all" }).click();
    await review.getByRole("button", { name: ar ? "أنهِ المراجعة" : "Finish review" }).click();
    await expect(review).toBeHidden({ timeout: 15_000 });

    // History is beside Ask Eulen where the bar has room, and in the document's menu where not.
    const history = page.getByRole("button", { name: ar ? "السجلّ" : "History", exact: true });
    if (await history.isVisible()) await history.click();
    else {
      await page.getByRole("button", { name: ar ? /^المزيد/ : /^More for/ }).click();
      await page.getByRole("menuitem", { name: ar ? "السجلّ" : "History" }).click();
    }
    await expect(page.getByRole("list", { name: ar ? "النسخ" : "Versions" })).toBeVisible();
    await shoot(page, `${at.name}-history`, big, forced);
  });
}
