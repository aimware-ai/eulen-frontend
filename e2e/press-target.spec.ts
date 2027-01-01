/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { settle } from "./settle";
import { rem } from "./scale";

/**
 * A press keeps its whole target (CLAUDE.md §4.2, WCAG 2.5.8; 09-motion.md §4.8): a control that settles
 * to 97% or 90% while held must still answer a press that starts at the edge of its 44 px target and
 * lasts as long as a person's does. Before, the hit area shrank with the control, so the release landed
 * outside it and the press did nothing. Each test holds the press for 200 ms, longer than the settle
 * (`motion.press`, 150 ms), in Chromium, Firefox and WebKit.
 */

// At twice the density a press lands on the half pixel it names, as on most phones and laptops; at
// one, it is rounded to a whole pixel, which can hide a target a fraction of a pixel too small.
test.use({ deviceScaleFactor: 2 });

/** How long a person's press lasts, give or take: past the end of the settle. */
const HOLD_MS = 200;

/** A busy machine can take several seconds to start the playground. */
const SLOW = { timeout: 15_000 };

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

/** The control's drawn box, once it has stopped moving. */
async function settledBox(control: Locator) {
  await centerInView(control);
  await settle(control);
  const box = await control.boundingBox();
  if (!box) throw new Error("not drawn");
  return box;
}

/** Whether what lies at this point is the control or something inside it. */
async function hits(page: Page, control: Locator, x: number, y: number): Promise<boolean> {
  const handle = await control.elementHandle();
  return page.evaluate(
    ([target, px, py]) => {
      const found = document.elementFromPoint(px, py);
      return found !== null && target instanceof Element && target.contains(found);
    },
    [handle, x, y] as const,
  );
}

/**
 * Presses at a point, holds as a person does, and lets go at the same point. With a control, checks
 * that the point is the control's at rest and still while held, at its most settled.
 */
/**
 * The first whole CSS pixel at least half a pixel inside the edge of the 44 px band centered on `center`.
 * Firefox delivers a press at a whole pixel, and the interface now sits at fractions of one: a point
 * planned half a pixel in arrives on the band's edge, or past it.
 */
function bandEdge(center: number): number {
  return Math.ceil(center - 21.5);
}

async function holdPress(page: Page, x: number, y: number, control?: Locator) {
  if (control) expect(await hits(page, control, x, y)).toBe(true);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  if (control) expect(await hits(page, control, x, y)).toBe(true);
  await page.mouse.up();
}

test.describe("a held press at the edge of the 44 px target", () => {
  test("chooses a Button", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const grid = page.getByRole("group", { name: "View" }).getByRole("button", { name: "Grid" });
    await expect(grid).toHaveAttribute("aria-pressed", "false");
    const box = await settledBox(grid);
    // Drawn shorter than 44 px, so 21.5 px above its center lies in the reach the hit area adds.
    expect(box.height).toBeLessThan(43);
    await holdPress(page, box.x + box.width / 2, bandEdge(box.y + box.height / 2));
    await expect(grid).toHaveAttribute("aria-pressed", "true");
  });

  test("chooses a Chip", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const notes = specimen(page, "chip", "As filters").getByRole("button", {
      name: "Notes",
      exact: true,
    });
    await expect(notes).toHaveAttribute("aria-pressed", "false");
    const box = await settledBox(notes);
    expect(box.height).toBeLessThan(43);
    await holdPress(page, box.x + box.width / 2, bandEdge(box.y + box.height / 2));
    await expect(notes).toHaveAttribute("aria-pressed", "true");
  });

  test("checks a Checkbox without a visible label", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const box = specimen(page, "checkbox", "States").locator(".eulen-choice-box[data-standalone]");
    await expect(box).toHaveAttribute("aria-checked", "false");
    const drawn = await settledBox(box);
    expect(drawn.height).toBeCloseTo(rem(1), 0);
    await holdPress(page, drawn.x + drawn.width / 2, bandEdge(drawn.y + drawn.height / 2));
    await expect(box).toHaveAttribute("aria-checked", "true");
  });

  test("steps a Number Field", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const shell = specimen(page, "number-field", "Sizes").locator(".eulen-number-field").first();
    const increase = shell.getByRole("button", { name: "Increase" });
    const field = shell.getByRole("spinbutton");
    await expect(field).toHaveValue("20");
    const box = await settledBox(increase);
    expect(box.height).toBeCloseTo(rem(2) - 2 - rem(0.5), 0);
    // A step steps on the press and repeats while it is held, as at the center: the point stays the
    // button's throughout, so the repeat is not cut short. How many repeats a hold makes is timing.
    await holdPress(page, box.x + box.width / 2, bandEdge(box.y + box.height / 2), increase);
    await expect.poll(async () => Number(await field.inputValue())).toBeGreaterThanOrEqual(21);
  });

  test("chooses a Date Picker day", async ({ page }) => {
    // The month the picker opens on is today's.
    await page.clock.setFixedTime(new Date(2026, 11, 2, 10, 0));
    await openPlayground(page, "en", SLOW);
    const single = specimen(page, "date-picker", "A single date");
    await centerInView(single);
    await single.getByRole("button", { name: /Exam day/ }).click();
    const target = page
      .getByRole("grid")
      .getByRole("button", { name: "Friday, December 18, 2026", exact: true });
    await expect(target).toHaveCount(1);
    await settle(page.locator(".eulen-date-picker-popup"));
    const box = await target.boundingBox();
    if (!box) throw new Error("no day");
    // The day is the 44 px target itself; held, it settles to 90%, inside the point. Its box sits at a
    // fraction of a pixel, which Firefox measures to single precision (44.00006).
    expect(box.height).toBeCloseTo(44, 3);
    await holdPress(page, box.x + box.width / 2, bandEdge(box.y + box.height / 2), target);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("chooses a Time Picker row", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const field = specimen(page, "time-picker", "A time of day");
    await centerInView(field);
    await field.getByRole("button", { name: "Time, 9:00 AM" }).click();
    const target = page.getByRole("listbox", { name: "Hour" }).getByRole("option", {
      name: "10",
      exact: true,
    });
    await expect(target).toHaveCount(1);
    await settle(page.locator(".eulen-time-picker-popup"));
    const box = await target.boundingBox();
    if (!box) throw new Error("no row");
    // The row is the 44 px target itself; held, it settles to 90% (2.2 px in from each edge), and the
    // point stays inside. The popup can sit at a fraction of a pixel, and Firefox delivers a press at a
    // whole CSS pixel: the point is the first whole pixel inside the top edge, half a pixel in.
    expect(box.height).toBe(44);
    await holdPress(page, box.x + box.width / 2, Math.ceil(box.y) + 0.5, target);
    // A choice applies at once; the columns stay open for the minute.
    await expect(field.getByRole("button", { name: "Time, 10:00 AM" })).toBeVisible();
    await expect(target).toHaveAttribute("aria-selected", "true");
  });

  test("chooses an Action Card", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const notes = specimen(page, "action-card", "As a filter").getByRole("button", {
      name: "Notes",
    });
    await expect(notes).toHaveAttribute("aria-pressed", "false");
    const box = await settledBox(notes);
    // The first whole pixel half a pixel inside its top edge (Firefox presses at whole pixels): the card
    // is its own target; held, it settles inside the point.
    await holdPress(page, box.x + box.width / 2, Math.ceil(box.y + 0.5), notes);
    await expect(notes).toHaveAttribute("aria-pressed", "true");
  });
});
