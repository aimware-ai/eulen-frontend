/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { wcagViolations } from "./axe";

/**
 * The Dropdown and the Select in the design playground (docs/design/components/Dropdown.md, Select.md),
 * in Chromium, Firefox and WebKit.
 */

async function openPlayground(page: Page, language: "en" | "ar" = "en") {
  await page.goto("/preview");
  // Waits by count, not `toBeVisible`: in Playwright's Firefox, a visibility check followed by axe's
  // geometry rules crashes the page (see buttons.spec.ts).
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  }
}

/** The first specimen with this title, in page order, within a section when one is given. */
function specimen(page: Page, title: string, section?: "dropdown" | "select"): Locator {
  return page
    .locator(section ? `#${section} figure.pg-specimen` : "figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

/**
 * Scans the page with a Select's list open. Playwright's Firefox crashes intermittently during this
 * scan (bisected 2026-12-01: the page stays up with the list open, idle, hovered and named by script;
 * the crash needs axe's injected scan around automation steps on the trigger). There, the open list
 * is covered by every other assertion, and the closed Selects by the whole-playground scans;
 * Chromium and WebKit scan it open.
 */
async function expectOpenSelectAccessible(page: Page, browserName: string) {
  if (browserName === "firefox") return;
  expect(await wcagViolations(page)).toEqual([]);
}

/**
 * Scrolls a trigger to the middle of the viewport before its menu is opened and scanned. Near the
 * bottom, a menu rightly opens upward over the controls above it, and axe counts covered controls as
 * too small to hit (`target-size`).
 */
async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

/** The sliding highlight's position inside its menu, from its inline style. */
function highlightOf(menu: Locator) {
  return menu.locator(".eulen-menu-highlight");
}

test.describe("dropdown", () => {
  // The whole playground is scanned with menus open: more than the default 30 s in Firefox and WebKit.
  test.slow();

  test("opens from its trigger with 44 px rows, and the highlight slides to the row under the pointer", async ({
    page,
  }) => {
    await openPlayground(page);
    const trigger = specimen(page, "Actions", "dropdown").getByRole("button", {
      name: "More actions for Lecture 7 notes",
    });
    await centerInView(trigger);
    await trigger.click();
    const menu = page.getByRole("menu");
    await expect(menu).toHaveCount(1);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    const heights = await menu
      .locator(".eulen-menu-item")
      .evaluateAll((rows) =>
        rows.map((row) => (row instanceof HTMLElement ? row.offsetHeight : 0)),
      );
    expect(heights.every((height) => height >= 44)).toBe(true);

    const highlight = highlightOf(menu);
    await menu.getByRole("menuitem", { name: "Duplicate" }).hover();
    await expect(highlight).toHaveAttribute("data-visible", "");
    const first = await highlight.evaluate((element) =>
      element instanceof HTMLElement ? element.style.translate : "",
    );
    await menu.getByRole("menuitem", { name: "Copy link" }).hover();
    await expect
      .poll(() =>
        highlight.evaluate((element) =>
          element instanceof HTMLElement ? element.style.translate : "",
        ),
      )
      .not.toBe(first);
    // The surface glides (it has a transition), it does not jump.
    await expect(highlight).not.toHaveAttribute("data-instant");
    expect(await wcagViolations(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("runs the shortcuts it shows, and moves to the trash with an undo", async ({ page }) => {
    await openPlayground(page);
    await page.locator("#dropdown").scrollIntoViewIfNeeded();
    await page.keyboard.press("Alt+Shift+KeyD");
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Made a copy of Lecture 7 notes" }),
    ).toHaveCount(1);

    await specimen(page, "Actions", "dropdown")
      .getByRole("button", { name: "More actions for Lecture 7 notes" })
      .click();
    await page.getByRole("menuitem", { name: "Move to trash" }).click();
    const toast = page
      .locator(".eulen-toast")
      .filter({ hasText: "Moved Lecture 7 notes to the trash" });
    await expect(toast).toHaveCount(1);
    await expect(toast.getByRole("button", { name: "Undo" })).toHaveCount(1);
  });

  test("keeps the menu open for checked rows, and the highlight rests on the current choice", async ({
    page,
  }) => {
    await openPlayground(page);
    const trigger = specimen(page, "Checked items").getByRole("button", { name: "View" });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    const menu = page.getByRole("menu");
    const pages = menu.getByRole("menuitemcheckbox", { name: "Page numbers" });
    await expect(pages).toHaveAttribute("aria-checked", "false");
    await pages.click();
    await expect(pages).toHaveAttribute("aria-checked", "true");
    await expect(menu).toBeVisible();

    await menu.getByRole("menuitemradio", { name: "Title" }).click();
    await expect(menu.getByRole("menuitemradio", { name: "Title" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    // With the pointer outside, the highlight returns to the chosen row.
    await page.mouse.move(5, 5);
    const title = menu.getByRole("menuitemradio", { name: "Title" });
    const expected = await title.evaluate((row) =>
      row instanceof HTMLElement ? row.offsetHeight : 0,
    );
    await expect
      .poll(() =>
        highlightOf(menu).evaluate((element) =>
          element instanceof HTMLElement ? element.style.height : "",
        ),
      )
      .toBe(`${expected}px`);
    await expect(highlightOf(menu)).toHaveAttribute("data-visible", "");
  });

  test("opens a submenu toward the inline end: right in English, left in Arabic", async ({
    page,
  }) => {
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      const isEnglish = language === "en";
      const trigger = page.getByRole("button", { name: isEnglish ? "Organize" : "تنظيم" });
      await centerInView(trigger);
      await trigger.click();
      const moveTo = page.getByRole("menuitem", { name: isEnglish ? "Move to" : "نقل إلى" });
      await moveTo.hover();
      await expect(page.getByRole("menu")).toHaveCount(2);
      const parent = await page.getByRole("menu").first().boundingBox();
      const child = await page.getByRole("menu").last().boundingBox();
      if (!parent || !child) throw new Error("no menus");
      if (isEnglish) expect(child.x).toBeGreaterThan(parent.x + parent.width - 1);
      else expect(child.x + child.width).toBeLessThan(parent.x + 1);
      // The path stays lit while the submenu is open.
      await expect(moveTo).toHaveAttribute("data-popup-open", "");
      expect(await wcagViolations(page)).toEqual([]);
    }
  });

  test("a segmented row moves its indicator to the new choice; reduced motion paints it in place", async ({
    page,
  }) => {
    await openPlayground(page);
    const trigger = page.getByRole("button", { name: "Reading" });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    const menu = page.getByRole("menu");
    const indicator = menu.locator(".eulen-menu-segment-indicator").first();
    const before = await indicator.evaluate((element) =>
      element instanceof HTMLElement ? element.style.translate : "",
    );
    const large = menu.getByRole("menuitemradio", { name: "Large" });
    await large.click();
    await expect(large).toHaveAttribute("aria-checked", "true");
    await expect
      .poll(() =>
        indicator.evaluate((element) =>
          element instanceof HTMLElement ? element.style.translate : "",
        ),
      )
      .not.toBe(before);
    await expect(page.locator(".pg-reading-page")).toHaveAttribute("data-size", "large");
    // Icon-only segments are named.
    await expect(menu.getByRole("menuitemradio", { name: "Roomy" })).toHaveCount(1);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    await trigger.click();
    await expect(page.getByRole("menu").locator(".eulen-menu-segment-indicator")).toHaveCount(0);
    await expect(page.getByRole("menu").locator(".eulen-menu-highlight")).toHaveCount(0);
  });
});

test.describe("select", () => {
  test.slow();

  test("opens a list at least as wide as its trigger, and shows the choice in the trigger", async ({
    page,
    browserName,
  }) => {
    await page.goto("/preview#select");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const trigger = specimen(page, "With a label and a hint").getByRole("combobox", {
      name: "Citation style",
    });
    await expect(trigger).toHaveText("Choose a style");
    // Opened from the keyboard and scanned before anything is measured or clicked.
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const list = page.getByRole("listbox");
    await expect(list).toHaveCount(1);
    await expectOpenSelectAccessible(page, browserName);
    // Measured once it has grown in from 95%.
    // The surface around the listbox (its padding and edge included) is what matches the trigger.
    const surface = page.locator(".eulen-select-popup");
    await surface.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    );
    const triggerBox = await trigger.boundingBox();
    const listBox = await surface.boundingBox();
    if (!triggerBox || !listBox) throw new Error("no select");
    expect(listBox.width).toBeGreaterThanOrEqual(triggerBox.width - 1);
    // Below the trigger, or above it when there is no room below; never over it.
    const below = listBox.y >= triggerBox.y + triggerBox.height;
    const above = listBox.y + listBox.height <= triggerBox.y;
    expect(below || above).toBe(true);
    await expect(trigger.locator(".eulen-select-chevron")).toHaveCSS("rotate", "180deg");

    await list.getByRole("option", { name: "Harvard" }).click();
    await expect(list).toBeHidden();
    await expect(trigger).toHaveText("Harvard");
  });

  test("opens a long list with the current value in view, chosen by keyboard", async ({ page }) => {
    await openPlayground(page);
    const trigger = page.getByRole("combobox", { name: "Daily study reminder" });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const list = page.getByRole("listbox");
    const current = list.getByRole("option", { name: "6:00 PM" });
    await expect(current).toHaveAttribute("aria-selected", "true");
    await expect(current).toBeInViewport();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(list).toBeHidden();
    await expect(trigger).toHaveText("6:30 PM");
    await expect(trigger).toBeFocused();
  });

  test("in a form, says what is missing only after submitting", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "In a form");
    const trigger = form.getByRole("combobox", { name: "Citation style" });
    await trigger.scrollIntoViewIfNeeded();
    await expect(trigger).not.toHaveAttribute("aria-invalid");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(trigger).toHaveAttribute("aria-invalid", "true");
    await expect(trigger).toHaveAccessibleDescription("Choose a citation style to save.");

    await trigger.click();
    await page.getByRole("option", { name: "Chicago" }).click();
    await expect(trigger).not.toHaveAttribute("aria-invalid");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Citation style saved: Chicago" }),
    ).toHaveCount(1);
  });

  test("works in Arabic: mirrored, with Arabic-Indic digits", async ({ page, browserName }) => {
    await page.goto("/preview#select");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const trigger = page.getByRole("combobox", { name: "تذكير يومي بالمذاكرة" });
    await expect(trigger).toHaveText(/٦:٠٠/);
    // Opened from the keyboard and scanned before anything is measured (see above).
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("listbox")).toHaveCount(1);
    await expectOpenSelectAccessible(page, browserName);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);

    const box = await trigger.boundingBox();
    const chevron = await trigger.locator(".eulen-select-chevron").boundingBox();
    if (!box || !chevron) throw new Error("no select");
    // The chevron sits at the inline end, which is the left in Arabic.
    expect(chevron.x).toBeLessThan(box.x + box.width / 2);
  });

  test("an open Dropdown passes WCAG 2.2 AA in dark with high contrast", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.getByRole("button", { name: "High", exact: true }).click();
    const view = specimen(page, "Checked items").getByRole("button", { name: "View" });
    await centerInView(view);
    await view.click();
    await page.getByRole("menuitemcheckbox", { name: "Sources" }).hover();
    expect(await wcagViolations(page)).toEqual([]);
  });

  test("an open Select passes WCAG 2.2 AA in dark with high contrast", async ({
    page,
    browserName,
  }) => {
    await page.goto("/preview#select");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.getByRole("button", { name: "High", exact: true }).click();
    // Opened from the keyboard and scanned before anything is measured (see above).
    await specimen(page, "Icons and descriptions").getByRole("combobox").focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("listbox")).toHaveCount(1);
    await expectOpenSelectAccessible(page, browserName);
  });
});
