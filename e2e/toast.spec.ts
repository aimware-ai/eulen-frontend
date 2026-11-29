import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function openPreview(page: Page, language: "en" | "ar" = "en") {
  await page.goto("/preview/toast");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  }
}

/** Toasts that are on screen and not leaving. */
function cards(page: Page) {
  return page.locator(".eulen-toast:not([data-ending-style])");
}

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

test.describe("toast", () => {
  test("shows every state without WCAG 2.2 AA violations, in English and Arabic", async ({
    page,
  }) => {
    for (const language of ["en", "ar"] as const) {
      await openPreview(page, language);
      const isEnglish = language === "en";
      await page.getByRole("button", { name: isEnglish ? "Copy a link" : "نسخ رابط" }).click();
      await page
        .getByRole("button", { name: isEnglish ? "Export a summary" : "تصدير ملخّص" })
        .click();
      await page
        .getByRole("button", {
          name: isEnglish ? "Upload a file that fails" : "رفع ملف يتعذّر رفعه",
        })
        .click();
      // Waits by count, not `toBeVisible`: in Playwright's Firefox, a visibility check on the failure
      // toast followed by axe's geometry rules crashes the page (reproduced only under automation,
      // 2026-11-29); visibility is asserted in the other tests.
      await expect(page.locator('.eulen-toast[data-status="failure"]')).toHaveCount(1);
      await expectNoViolations(page);

      // Expanded, with every toast's controls exposed.
      await page.keyboard.press("F6");
      const region = page.locator(".eulen-toast-viewport");
      await expect(region).toBeFocused();
      await expect(region).toHaveAttribute("data-expanded", "");
      await expect(region).toBeVisible();
      await expectNoViolations(page);
    }
  });

  test("closes a settled toast after five seconds but keeps a failure until it is dismissed", async ({
    page,
  }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Copy a link" }).click();
    await page.getByRole("button", { name: "Upload a file that fails" }).click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await page.mouse.move(0, 0);

    await expect(page.locator('.eulen-toast[data-status="idle"]')).toHaveCount(0, {
      timeout: 8000,
    });
    await page.waitForTimeout(3000);
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toHaveAttribute("data-status", "failure");
  });

  test("pauses the timer while the stack is hovered", async ({ page }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Copy a link" }).click();
    const card = cards(page).first();
    await card.hover();
    await page.waitForTimeout(6500);
    await expect(card).toBeVisible();

    await page.mouse.move(0, 0);
    await expect(cards(page)).toHaveCount(0, { timeout: 8000 });
  });

  test("turns a failure into a success in place when the retry works", async ({ page }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Upload a file that fails" }).click();
    const failure = page.locator('.eulen-toast[data-status="failure"]');
    await expect(failure).toBeVisible();
    await expect(failure.getByText("Reference")).toBeVisible();

    await page.keyboard.press("F6");
    await failure.getByRole("button", { name: "Try again" }).click();
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toHaveAttribute("data-status", "success");
    await expect(cards(page).first().getByText("Reference")).toHaveCount(0);
  });

  test("updates the same failure instead of stacking a second one", async ({ page }) => {
    await openPreview(page);
    const upload = page.getByRole("button", { name: "Upload a file that fails" });
    await upload.click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await upload.click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await expect(cards(page)).toHaveCount(1);
  });

  test("dismisses the focused toast with Escape", async ({ page }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Upload a file that fails" }).click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await page.keyboard.press("F6");
    await page.keyboard.press("Tab");
    await expect(page.locator(".eulen-toast:focus-within")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(cards(page)).toHaveCount(0);
  });

  test("sits at inline-end: bottom right in English, bottom left in Arabic", async ({ page }) => {
    for (const language of ["en", "ar"] as const) {
      await openPreview(page, language);
      await page
        .getByRole("button", { name: language === "en" ? "Copy a link" : "نسخ رابط" })
        .click();
      const box = await cards(page).first().boundingBox();
      const width = page.viewportSize()?.width ?? 0;
      expect(box).not.toBeNull();
      if (!box) return;
      const center = box.x + box.width / 2;
      if (language === "en") expect(center).toBeGreaterThan(width / 2);
      else expect(center).toBeLessThan(width / 2);
    }
  });

  test("works with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPreview(page);
    await page.getByRole("button", { name: "Export a summary" }).click();
    await expect(cards(page).first()).toHaveAttribute("data-status", "success", { timeout: 4000 });
    await expect(page.locator('.eulen-toast-badge[data-status="success"]')).toHaveCSS(
      "animation-name",
      "none",
    );
  });
});
