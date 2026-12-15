import { expect, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { wcagViolations } from "./axe";

/** Toasts that are on screen and not leaving. */
function cards(page: Page) {
  return page.locator(".eulen-toast:not([data-ending-style])");
}

/** The Toast's section and the stack it shows toasts in (a portal outside the section). */
async function expectNoViolations(page: Page) {
  expect(await wcagViolations(page, [], ["#toast", ".eulen-toast-viewport"])).toEqual([]);
}

test.describe("toast", () => {
  test("shows every state without WCAG 2.2 AA violations, in English and Arabic", async ({
    page,
  }) => {
    // Four scans and two page loads, in two languages: more than the default 30 s in WebKit.
    test.slow();
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      const isEnglish = language === "en";
      await page.getByRole("button", { name: isEnglish ? "Copy a link" : "نسخ رابط" }).click();
      await page
        .getByRole("button", { name: isEnglish ? "Export a summary" : "تصدير ملخّص" })
        .click();
      await page
        .getByRole("button", {
          name: isEnglish ? "Export that fails" : "تصدير يتعذّر إتمامه",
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
      await expectNoViolations(page);
    }
  });

  test("closes a settled toast after five seconds but keeps a failure until it is dismissed", async ({
    page,
  }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Copy a link" }).click();
    await page.getByRole("button", { name: "Export that fails" }).click();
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
    await openPlayground(page);
    await page.getByRole("button", { name: "Copy a link" }).click();
    const card = cards(page).first();
    await card.hover();
    await page.waitForTimeout(6500);
    await expect(card).toBeVisible();

    await page.mouse.move(0, 0);
    await expect(cards(page)).toHaveCount(0, { timeout: 8000 });
  });

  test("turns a failure into a success in place when the retry works", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Export that fails" }).click();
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
    await openPlayground(page);
    const failingExport = page.getByRole("button", { name: "Export that fails" });
    await failingExport.click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await failingExport.click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await expect(cards(page)).toHaveCount(1);
  });

  test("dismisses the focused toast with Escape", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Export that fails" }).click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toBeVisible();
    await page.keyboard.press("F6");
    await page.keyboard.press("Tab");
    await expect(page.locator(".eulen-toast:focus-within")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(cards(page)).toHaveCount(0);
  });

  test("sits at inline-end: bottom right in English, bottom left in Arabic", async ({ page }) => {
    // Two page loads, in two languages: more than the default 30 s in WebKit (main's CI timed out in
    // this test's click twice, runs 49265416980 and 49323477795).
    test.slow();
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      await page
        .getByRole("button", { name: language === "en" ? "Copy a link" : "نسخ رابط" })
        .click();
      // Measured once it is on screen: a box read before the toast renders is null.
      await expect(cards(page).first()).toBeVisible();
      const box = await cards(page).first().boundingBox();
      const width = page.viewportSize()?.width ?? 0;
      expect(box).not.toBeNull();
      if (!box) return;
      const center = box.x + box.width / 2;
      if (language === "en") expect(center).toBeGreaterThan(width / 2);
      else expect(center).toBeLessThan(width / 2);
    }
  });

  test("shimmers a pending title in its reading direction until the work settles", async ({
    page,
  }) => {
    // Two page loads, in two languages: more than the default 30 s in WebKit.
    test.slow();
    // The page's clock is held while the pending title is read: the export's work (1.6 s) must not
    // finish first, as it did on a slow WebKit runner, leaving no pending title for the reads below.
    await page.clock.install();
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      // Stopped before the export starts, so its 1.6 s cannot run out while the reads below are made.
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 2_000);
      await page
        .getByRole("button", { name: language === "en" ? "Export a summary" : "تصدير ملخّص" })
        .click();
      const title = page.locator('.eulen-toast[data-status="pending"] .eulen-toast-title');
      const words = title.locator('[data-shimmer="loop"]');
      await expect(words).toHaveCSS(
        "animation-name",
        language === "en" ? "eulen-shimmer" : "eulen-shimmer-rtl",
      );
      await expect(words).toHaveCSS("animation-iteration-count", "infinite");
      // At rest between sweeps the title is the secondary color; the band brings it up to the primary.
      const ground = await words.evaluate((element) => getComputedStyle(element).backgroundColor);
      const secondary = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-text-secondary)";
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      expect(ground).toBe(secondary);
      // The work goes on, and settles.
      await page.clock.resume();
      await expect(cards(page).first()).toHaveAttribute("data-status", "success");
      await expect(cards(page).first().locator("[data-shimmer]")).toHaveCount(0);
    }
  });

  test("works with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlayground(page);
    await page.getByRole("button", { name: "Export a summary" }).click();
    const pendingWords = page.locator('.eulen-toast[data-status="pending"] [data-shimmer]');
    await expect(pendingWords).toHaveCSS("animation-name", "none");
    await expect(pendingWords).toHaveCSS("background-image", "none");
    await expect(cards(page).first()).toHaveAttribute("data-status", "success", { timeout: 4000 });
    await expect(page.locator('.eulen-toast-badge[data-status="success"]')).toHaveCSS(
      "animation-name",
      "none",
    );
  });
});
