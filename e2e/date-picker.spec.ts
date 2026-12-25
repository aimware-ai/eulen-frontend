/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import * as playground from "./playground";
import { wcagViolations } from "./axe";
import { settle } from "./settle";
import { rem } from "./scale";

/**
 * The date picker in the design playground (docs/design/components/DatePicker.md), in Chromium,
 * Firefox and WebKit. The clock is fixed, so the calendar opens on a known month. Its WCAG 2.2 AA scans
 * run with the whole playground, in every appearance and both languages (buttons.spec.ts,
 * appearance.spec.ts); the open calendar is scanned here.
 */

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts).
test.beforeEach(({ browserName }) => {
  if (browserName === "webkit") test.setTimeout(test.info().timeout * 3);
});

/** The playground on a fixed day, so the calendar opens on a known month. */
async function openPlayground(page: Page, language: "en" | "ar" = "en") {
  await page.clock.setFixedTime(new Date(2026, 11, 2, 10, 0));
  await playground.openPlayground(page, language);
}

/** The first specimen with this title in the date picker's section. */
function specimen(page: Page, title: string): Locator {
  return page
    .locator("#date-picker figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

function day(page: Page, name: string): Locator {
  return page.getByRole("grid").getByRole("button", { name, exact: true });
}

/** Whether the sliding highlight lies exactly on this day, once it has settled. */
async function expectHighlightOn(page: Page, target: Locator) {
  await settle(page.locator(".eulen-date-picker-popup"));
  const highlight = page.locator(".eulen-calendar-highlight");
  await expect(highlight).toHaveAttribute("data-visible", "");
  const [surface, box] = await Promise.all([highlight.boundingBox(), target.boundingBox()]);
  if (!surface || !box) throw new Error("not drawn");
  expect(Math.abs(surface.x - box.x)).toBeLessThan(1);
  expect(Math.abs(surface.y - box.y)).toBeLessThan(1);
  expect(Math.abs(surface.width - box.width)).toBeLessThan(1);
  expect(Math.abs(surface.height - box.height)).toBeLessThan(1);
}

/** Opens the first calendar at this viewport width and measures it once it has grown in. */
async function measureCalendar(page: Page, width: number, language: "en" | "ar") {
  await page.setViewportSize({ width, height: 720 });
  await openPlayground(page, language);
  const single = page.locator("#date-picker figure.pg-specimen").first();
  await centerInView(single);
  await single.locator(".eulen-date-picker-trigger").click();
  const popup = page.locator(".eulen-date-picker-popup");
  await expect(page.getByRole("grid")).toHaveCount(1);
  await settle(popup);
  return popup.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const days = [...element.querySelectorAll(".eulen-calendar-day")].map((cell) => {
      const rect = cell.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    return {
      start: box.left,
      end: box.right,
      days,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

test.describe("date picker", () => {
  test("draws at 2, 2.25 and 3 rem, each answering to a 44 px tall press", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "Sizes");
    await centerInView(sizes);
    const triggers = sizes.locator(".eulen-date-picker-trigger");
    const heights = await triggers.evaluateAll((all) =>
      all.map((trigger) => trigger.getBoundingClientRect().height),
    );
    expect(heights).toHaveLength(3);
    [2, 2.25, 3].forEach((size, index) => expect(heights[index]).toBeCloseTo(rem(size), 0));
    // 21.5 px above the small button's center is still the button.
    const small = await triggers.first().boundingBox();
    if (!small) throw new Error("no trigger");
    await page.mouse.click(small.x + small.width / 2, small.y + small.height / 2 - 21.5);
    await expect(page.getByRole("dialog")).toHaveCount(1);
  });

  test("opens on today, moves by keyboard, chooses with Enter and returns to its button", async ({
    page,
  }) => {
    await openPlayground(page);
    const single = specimen(page, "A single date");
    await centerInView(single);
    const trigger = single.getByRole("button", { name: /Exam day/ });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Choose a date" });
    await expect(dialog).toHaveCount(1);
    await expect(page.getByRole("grid", { name: "December 2026" })).toHaveCount(1);
    const today = day(page, "Wednesday, December 2, 2026");
    await expect(today).toBeFocused();
    await expect(today).toHaveAttribute("aria-current", "date");

    // Each day is a 44 px target, measured once the calendar has finished growing in. The calendar sits
    // at a fraction of a pixel, which Firefox measures to single precision (44.00006).
    await settle(page.locator(".eulen-date-picker-popup"));
    const cell = await today.boundingBox();
    expect(cell?.width).toBeCloseTo(44, 3);
    expect(cell?.height).toBeCloseTo(44, 3);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await expect(day(page, "Thursday, December 10, 2026")).toBeFocused();
    await page.keyboard.press("PageDown");
    await expect(page.getByRole("grid", { name: "January 2027" })).toHaveCount(1);
    await expect(day(page, "Sunday, January 10, 2027")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveText("Jan 10, 2027");
  });

  // The margin to the screen's edges gives way first, then the padding (date-picker.css): the margin is
  // what the room beside seven 44 px days and the 2 px edge leaves over 0.75 rem of padding a side, at
  // most 0.75 rem. One test per width and language, so each loads the page once.
  for (const width of [358, 340, 320, 318]) {
    const margin = Math.min(Math.max((width - 7 * 44 - 2) / 2 - rem(0.75), 0), rem(0.75));
    for (const language of ["en", "ar"] as const) {
      test(`keeps every day 44 px wide at ${width} px, inside the screen (${language})`, async ({
        page,
      }) => {
        const calendar = await measureCalendar(page, width, language);
        expect(calendar.days).toHaveLength(42);
        for (const size of calendar.days) expect(size).toEqual({ width: 44, height: 44 });
        expect(calendar.start).toBeGreaterThanOrEqual(margin - 0.5);
        expect(calendar.end).toBeLessThanOrEqual(width - margin + 0.5);
        expect(calendar.pageOverflow).toBeLessThanOrEqual(0);
      });
    }
  }

  test("shares the width equally where seven 44 px days and 0.25 rem of padding cannot fit", async ({
    page,
  }) => {
    const calendar = await measureCalendar(page, 280, "en");
    // The screen less the popup's 2 px edge and its 0.25 rem padding on each side, a seventh a day.
    const expected = (280 - 2 - 2 * rem(0.25)) / 7;
    for (const size of calendar.days) expect(size.width).toBeCloseTo(expected, 1);
    expect(calendar.start).toBeGreaterThanOrEqual(-0.5);
    expect(calendar.end).toBeLessThanOrEqual(280.5);
    expect(calendar.pageOverflow).toBeLessThanOrEqual(0);
  });
  test("passes WCAG 2.2 AA with the calendar open", async ({ page }) => {
    await openPlayground(page);
    const range = specimen(page, "Range");
    await centerInView(range);
    await range.getByRole("button", { name: /Study break/ }).click();
    await expect(page.getByRole("grid")).toHaveCount(1);
    // An open popup covers the controls beneath it (see axe.ts); each day is measured at 44 px above.
    // The date picker's section and its open calendar (a portal outside the section).
    expect(
      await wcagViolations(page, ["target-size"], ["#date-picker", ".eulen-menu-positioner"]),
    ).toEqual([]);
  });

  test("chooses a range in two presses, shading the days between", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "In a form");
    await centerInView(form);
    const trigger = form.getByRole("button", { name: /Study break/ });
    await trigger.click();
    await day(page, "Friday, December 18, 2026").click();
    await expect(page.getByText("Now choose the last day.")).toHaveCount(1);
    await day(page, "Monday, December 14, 2026").hover();
    await expect(page.locator(".eulen-calendar-cell[data-band]")).toHaveCount(5);
    // On the band, the highlight is a step darker than the band.
    await expect(page.locator(".eulen-calendar-highlight")).toHaveAttribute("data-variant", "band");
    await day(page, "Monday, December 14, 2026").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(trigger).toHaveText("Dec 14 – 18, 2026");
  });

  test("starts the week on Saturday in Arabic, where the left arrow is the next day", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const single = specimen(page, "تاريخ واحد");
    await centerInView(single);
    await single.getByRole("button", { name: /يوم الاختبار/ }).click();
    const grid = page.getByRole("grid", { name: "ديسمبر ٢٠٢٦" });
    await expect(grid.getByRole("columnheader").first()).toHaveAttribute("abbr", "السبت");
    // The week runs from the right: Saturday's column is the rightmost.
    const [first, last] = await Promise.all([
      grid.getByRole("columnheader").first().boundingBox(),
      grid.getByRole("columnheader").last().boundingBox(),
    ]);
    if (!first || !last) throw new Error("no header");
    expect(first.x).toBeGreaterThan(last.x);
    await expect(day(page, "الأربعاء، ٢ ديسمبر ٢٠٢٦")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(day(page, "الخميس، ٣ ديسمبر ٢٠٢٦")).toBeFocused();
  });

  test("writes the same date in each language's digits and month names", async ({ page }) => {
    await openPlayground(page);
    const formats = specimen(page, "Formats and locales");
    await centerInView(formats);
    await expect(formats.getByRole("button", { name: /^Full/ })).toHaveText(
      "Monday, December 14, 2026",
    );
    await expect(formats.getByRole("button", { name: /^كامل/ })).toHaveText(
      "الاثنين، ١٤ ديسمبر ٢٠٢٦",
    );
    // The Arabic column's calendar is laid out right to left inside the English page.
    await formats.getByRole("button", { name: /^كامل/ }).click();
    await expect(page.locator(".eulen-date-picker-popup")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("grid").getByRole("columnheader").first()).toHaveAttribute(
      "abbr",
      "السبت",
    );
  });

  // The Dropdown's sliding highlight (09-motion.md §4.10), in both reading directions.
  for (const [language, title, button, first, second, next, ahead] of [
    [
      "en",
      "A single date",
      /Exam day/,
      "Monday, December 14, 2026",
      "Wednesday, December 16, 2026",
      "Thursday, December 3, 2026",
      "ArrowRight",
    ],
    [
      "ar",
      "تاريخ واحد",
      /يوم الاختبار/,
      "الاثنين، ١٤ ديسمبر ٢٠٢٦",
      "الأربعاء، ١٦ ديسمبر ٢٠٢٦",
      "الخميس، ٣ ديسمبر ٢٠٢٦",
      "ArrowLeft",
    ],
  ] as const) {
    test(`slides its highlight from day to day under the pointer and the arrow keys (${language})`, async ({
      page,
    }) => {
      await openPlayground(page, language);
      const single = specimen(page, title);
      await centerInView(single);
      await single.getByRole("button", { name: button }).click();
      await expect(page.getByRole("grid")).toHaveCount(1);
      await settle(page.locator(".eulen-date-picker-popup"));

      const highlight = page.locator(".eulen-calendar-highlight");
      await expect(highlight).toHaveAttribute("aria-hidden", "true");
      // It glides on the Dropdown's values: 240 ms for its place and size, 120 ms for its fade.
      await expect(highlight).toHaveCSS("transition-duration", "0.24s, 0.24s, 0.24s, 0.12s");

      await day(page, first).hover();
      await expectHighlightOn(page, day(page, first));
      await day(page, second).hover();
      await expect(highlight).not.toHaveAttribute("data-instant");
      await expectHighlightOn(page, day(page, second));

      // The keyboard takes it from the pointer: focus is on today, and the next day is a key away.
      await page.keyboard.press(ahead);
      await expect(day(page, next)).toBeFocused();
      // Its focus ring shows too, in every browser, though the calendar was opened with a press.
      await expect(day(page, next)).toHaveCSS("outline-style", "solid");
      await expectHighlightOn(page, day(page, next));
    });
  }

  test("moves its highlight at once with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlayground(page);
    const single = specimen(page, "A single date");
    await centerInView(single);
    await single.getByRole("button", { name: /Exam day/ }).click();
    await day(page, "Monday, December 14, 2026").hover();
    const highlight = page.locator(".eulen-calendar-highlight");
    await expect(highlight).toHaveAttribute("data-visible", "");
    await expect(highlight).toHaveCSS("transition-duration", "0s");
    await expectHighlightOn(page, day(page, "Monday, December 14, 2026"));
  });

  test("slides a new month in, and not with reduced motion", async ({ page }) => {
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      await page.emulateMedia({ reducedMotion });
      await openPlayground(page);
      const single = specimen(page, "A single date");
      await centerInView(single);
      await single.getByRole("button", { name: /Exam day/ }).click();
      await page.getByRole("button", { name: "Next month" }).click();
      const animation = await page
        .locator(".eulen-calendar-grid tbody")
        .evaluate((element) => getComputedStyle(element).animationName);
      if (reducedMotion === "reduce") expect(animation).toBe("none");
      else expect(animation).toBe("eulen-calendar-in");
      await page.keyboard.press("Escape");
    }
  });

  test("does not open when read only or disabled, and keeps days outside its span", async ({
    page,
  }) => {
    await openPlayground(page);
    const states = specimen(page, "States");
    await centerInView(states);
    const triggers = states.locator(".eulen-date-picker-trigger");
    await triggers.nth(0).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(triggers.nth(1)).toBeDisabled();

    await triggers.nth(3).click();
    await expect(page.getByRole("button", { name: "Previous month" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(day(page, "Tuesday, December 1, 2026")).toHaveAttribute("aria-disabled", "true");
  });

  test("in a form, says what is missing, then saves", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "In a form");
    await centerInView(form);
    const exam = form.getByRole("button", { name: /Exam day/ });
    await form.getByRole("button", { name: "Save plan" }).click();
    await expect(exam).toHaveAttribute("aria-invalid", "true");
    await expect(exam).toBeFocused();
    await expect(exam).toHaveAccessibleDescription(
      "The day you sit the exam. Choose the day of your exam.",
    );

    await exam.click();
    await day(page, "Monday, December 14, 2026").click();
    await expect(exam).not.toHaveAttribute("aria-invalid");
    await form.getByRole("button", { name: "Save plan" }).click();
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Plan saved for December 14, 2026" }),
    ).toHaveCount(1);
  });
});
