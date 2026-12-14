/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground } from "./playground";
import { settle } from "./settle";

/**
 * Facts, the Timeline and the Time Picker in the design playground (docs/design/components/Facts.md,
 * Timeline.md, TimePicker.md), in Chromium, Firefox and WebKit. The whole playground's WCAG 2.2 AA
 * scans, in every appearance and both languages, cover their sections at rest too (appearance.spec.ts).
 */

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts).
test.beforeEach(({ browserName }) => {
  if (browserName === "webkit") test.setTimeout(test.info().timeout * 3);
});

function specimen(page: Page, section: string, title: string): Locator {
  return page
    .locator(`#${section} figure.pg-specimen`)
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

/** How many columns a fact's label and value take: two beside each other, or one above the other. */
async function columnsOf(fact: Locator): Promise<number> {
  return fact.evaluate(
    (element) => getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean).length,
  );
}

// ---------- Facts ----------

test.describe("facts", () => {
  test("set each label beside its value, and above it where the list is narrow", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "facts", timeout: 15_000 });
    const wide = specimen(page, "facts", "Rows").locator(".eulen-fact");
    const narrow = specimen(page, "facts", "Narrow").locator(".eulen-fact");
    await expect(wide).toHaveCount(4);
    expect(await columnsOf(wide.first())).toBe(2);
    expect(await columnsOf(narrow.first())).toBe(1);
    // A term and its definition, and the address left to right.
    const rows = specimen(page, "facts", "Rows");
    await expect(rows.getByRole("term").first()).toHaveText("Schedule");
    await expect(rows.getByRole("definition").nth(1).locator("[dir='ltr']")).toHaveText(
      "https://example.edu/reading-list",
    );
  });

  test("roll a figure to its new value, read whole", async ({ page }) => {
    await openPlayground(page, "en", { section: "facts", timeout: 15_000 });
    const figures = specimen(page, "facts", "Figures");
    await centerInView(figures);
    const actions = figures.getByRole("definition").first().locator(".eulen-visually-hidden");
    await expect(actions).toHaveText("1,186");
    await figures.getByRole("button", { name: "Add activity" }).click();
    await expect(actions).toHaveText("1,203");
    await expect(
      figures.getByRole("definition").nth(1).locator(".eulen-visually-hidden"),
    ).toHaveText("419");
  });

  test("in Arabic, write figures in Arabic-Indic digits", async ({ page }) => {
    await openPlayground(page, "ar", { section: "facts", timeout: 15_000 });
    const figures = page.locator("#facts .eulen-facts[data-layout='figures']");
    await expect(
      figures.getByRole("definition").first().locator(".eulen-visually-hidden"),
    ).toHaveText("١٬١٨٦");
  });
});

// ---------- Timeline ----------

test.describe("timeline", () => {
  test("is one tab stop, moved by the arrow keys, chooses with Enter, and meets WCAG 2.2 AA", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "en", { section: "timeline", timeout: 15_000 });
    const versions = page.locator("#timeline").getByRole("list", { name: "Versions" });
    await centerInView(versions);
    const points = versions.getByRole("button");
    await expect(points).toHaveCount(4);
    // Named by every word it shows (WCAG 2.5.3).
    await expect(points.first()).toHaveAccessibleName(
      "A version restored Dec 13, 2026, 9:41 AM Current version",
    );
    await expect(points.first()).toHaveAttribute("aria-current", "true");

    await points.first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(points.nth(1)).toBeFocused();
    await expect(points.nth(1)).toHaveAccessibleName(/You asked: “Make the conclusion shorter”$/);
    await page.keyboard.press("End");
    await expect(points.nth(3)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(points.nth(3)).toHaveAttribute("aria-current", "true");
    await expect(page.locator("#timeline").getByText("Showing: Created")).toBeVisible();
    // Only the point last reached holds the tab stop.
    for (const index of [0, 1, 2])
      await expect(points.nth(index)).toHaveAttribute("tabindex", "-1");
    // In English too: axe compares a name with the words seen only in Latin script.
    expect(await wcagViolations(page, [], ["#timeline"])).toEqual([]);
  });

  test("in Arabic, draws its line at the reading start and meets WCAG 2.2 AA", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "ar", { section: "timeline", timeout: 15_000 });
    const versions = page.locator("#timeline").getByRole("list", { name: "النسخ" });
    await centerInView(versions);
    // The bead sits at the right: the line runs down the reading start.
    const [bead, title] = await Promise.all([
      versions.locator(".eulen-timeline-bead").first().boundingBox(),
      versions.locator(".eulen-timeline-title").first().boundingBox(),
    ]);
    if (!bead || !title) throw new Error("not on screen");
    expect(bead.x).toBeGreaterThan(title.x);
    expect(await wcagViolations(page, [], ["#timeline"])).toEqual([]);
  });
});

// ---------- Time Picker ----------

/** Where a column's chosen row sits: its middle, against the middle of its column. */
async function chosenRow(dialog: Locator, column: string) {
  return dialog
    .getByRole("listbox", { name: column })
    .getByRole("option", { selected: true })
    .evaluate((row) => {
      const box = row.getBoundingClientRect();
      const frame = row.closest(".eulen-time-column")?.getBoundingClientRect();
      return {
        middle: box.top + box.height / 2,
        offCenter: frame
          ? Math.abs(box.top + box.height / 2 - (frame.top + frame.height / 2))
          : NaN,
        height: box.height,
      };
    });
}

test.describe("time picker", () => {
  test("opens on the chosen time, holds the choice in the middle, and chooses with the keys", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "A time of day");
    await centerInView(field);
    await field.getByRole("button", { name: "Time, 9:00 AM" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose a time" });
    await settle(dialog);
    await expect(dialog.getByRole("listbox")).toHaveCount(3);
    const hours = dialog.getByRole("listbox", { name: "Hour" });
    await expect(hours.getByRole("option", { name: "9", exact: true })).toBeFocused();
    // Every row is at least 44 px tall, and the three chosen rows read across as one time, in the
    // middle of their columns: the first minute too.
    for (const column of ["Hour", "Minute", "AM or PM"]) {
      const row = await chosenRow(dialog, column);
      expect(row.height).toBeGreaterThanOrEqual(44);
      expect(row.offCenter).toBeLessThan(1);
    }

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    for (let step = 0; step < 6; step += 1) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const trigger = field.getByRole("button", { name: "Time, 10:30 PM" });
    await expect(trigger).toBeVisible();
    // The columns glide to the new choice, which settles in the middle again.
    await expect
      .poll(async () =>
        Math.max(
          ...(await Promise.all(
            ["Hour", "Minute"].map(async (column) => (await chosenRow(dialog, column)).offCenter),
          )),
        ),
      )
      .toBeLessThan(1);
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(field.getByText("22:30", { exact: true })).toBeVisible();
  });

  test("in Arabic, writes Arabic-Indic digits, and puts AM or PM where the time is read last", async ({
    page,
  }) => {
    await openPlayground(page, "ar", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "وقت من اليوم");
    await centerInView(field);
    await field.getByRole("button", { name: "الوقت، ٩:٠٠ ص" }).click();
    const dialog = page.getByRole("dialog", { name: "اختر وقتًا" });
    await settle(dialog);
    await expect(dialog).toHaveAttribute("dir", "rtl");
    const hour = dialog
      .getByRole("listbox", { name: "الساعة" })
      .getByRole("option", { name: "٩", exact: true });
    await expect(hour).toBeFocused();
    // From left to right: AM or PM, then the hour and the minute, as "٩:٠٠ ص" is drawn.
    const [period, hours, minutes] = await Promise.all(
      ["صباحًا أو مساءً", "الساعة", "الدقيقة"].map((name) =>
        dialog.getByRole("listbox", { name }).boundingBox(),
      ),
    );
    if (!period || !hours || !minutes) throw new Error("not on screen");
    expect(period.x).toBeLessThan(hours.x);
    expect(hours.x).toBeLessThan(minutes.x);
    await page.keyboard.press("ArrowLeft");
    await expect(
      dialog.getByRole("listbox", { name: "صباحًا أو مساءً" }).getByRole("option", { name: "ص" }),
    ).toBeFocused();
  });

  test("on a phone's width, fits the screen with every row read whole", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openPlayground(page, "en", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "A time of day");
    await centerInView(field);
    await field.getByRole("button", { name: "Time, 9:00 AM" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose a time" });
    await settle(dialog);
    const box = await dialog.boundingBox();
    if (!box) throw new Error("not on screen");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    // No row is wider than its cell. Its text is measured, not its box, which its hit area (::after)
    // overhangs by a pixel.
    const clipped = await dialog.getByRole("option").evaluateAll((options) =>
      options
        .filter((option) => {
          const text = document.createRange();
          text.selectNodeContents(option);
          return text.getBoundingClientRect().width > option.clientWidth;
        })
        .map((option) => option.textContent),
    );
    expect(clipped).toEqual([]);
  });

  test("open, it meets WCAG 2.2 AA", async ({ page, browserName }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "en", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "A time of day");
    await centerInView(field);
    await field.getByRole("button", { name: "Time, 9:00 AM" }).click();
    await settle(page.getByRole("dialog", { name: "Choose a time" }));
    expect(
      await wcagViolations(page, ["target-size"], ["#time-picker", ".eulen-time-picker-popup"]),
    ).toEqual([]);
  });
});
