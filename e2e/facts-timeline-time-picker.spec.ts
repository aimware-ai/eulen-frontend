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

test.describe("time picker", () => {
  test("opens on the chosen time, moves by row and part of the day, and chooses with Enter", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "A time of day");
    await centerInView(field);
    await field.getByRole("button", { name: "Time, 9:00 AM" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose a time" });
    await settle(dialog);
    const list = dialog.getByRole("listbox", { name: "Time" });
    await expect(list.getByRole("group")).toHaveCount(4);
    await expect(list.getByRole("option", { name: "9:00 AM" })).toBeFocused();
    await expect(list.getByRole("option", { name: "9:00 AM" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // Every time is at least 44 px tall.
    const box = await list.getByRole("option", { name: "9:00 AM" }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    await page.keyboard.press("ArrowDown");
    await expect(list.getByRole("option", { name: "11:00 AM" })).toBeFocused();
    await page.keyboard.press("PageDown");
    await expect(list.getByRole("option", { name: "5:00 PM" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    const trigger = field.getByRole("button", { name: "Time, 5:30 PM" });
    await expect(trigger).toBeFocused();
    await expect(field.getByText("17:30", { exact: true })).toBeVisible();
  });

  test("in Arabic, mirrors left and right and writes Arabic-Indic digits", async ({ page }) => {
    await openPlayground(page, "ar", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "وقت من اليوم");
    await centerInView(field);
    await field.getByRole("button", { name: /^الوقت، / }).click();
    const dialog = page.getByRole("dialog", { name: "اختر وقتًا" });
    await settle(dialog);
    await expect(dialog).toHaveAttribute("dir", "rtl");
    const focused = dialog.locator(":focus");
    await expect(focused).toContainText("٩:٠٠");
    await page.keyboard.press("ArrowLeft");
    await expect(dialog.locator(":focus")).toContainText("٩:٣٠");
    // The next time sits to the left of the one before it.
    const [nine, half] = await Promise.all([
      dialog.getByRole("option", { name: "٩:٠٠ ص" }).boundingBox(),
      dialog.getByRole("option", { name: "٩:٣٠ ص" }).boundingBox(),
    ]);
    if (!nine || !half) throw new Error("not on screen");
    expect(half.x).toBeLessThan(nine.x);
  });

  test("on a phone's width, draws three times to a row, each whole, and moves by that row", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openPlayground(page, "en", { section: "time-picker", timeout: 15_000 });
    const field = specimen(page, "time-picker", "A time of day");
    await centerInView(field);
    await field.getByRole("button", { name: "Time, 9:00 AM" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose a time" });
    await settle(dialog);
    const list = dialog.getByRole("listbox", { name: "Time" });
    const tracks = await list
      .locator(".eulen-time-grid")
      .first()
      .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    expect(tracks).toBe(3);
    // No time is wider than its cell: every one is read whole. Its text is measured, not its box, which
    // its hit area (::after) overhangs by a pixel.
    const clipped = await list.getByRole("option").evaluateAll((options) =>
      options
        .filter((option) => {
          const text = document.createRange();
          text.selectNodeContents(option);
          return text.getBoundingClientRect().width > option.clientWidth;
        })
        .map((option) => option.textContent),
    );
    expect(clipped).toEqual([]);
    await expect(list.getByRole("option", { name: "9:00 AM" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(list.getByRole("option", { name: "10:30 AM" })).toBeFocused();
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
