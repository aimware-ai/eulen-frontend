/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The slider in the design playground (docs/design/components/Slider.md), in Chromium, Firefox and
 * WebKit. Its WCAG 2.2 AA scans run with the whole playground, in every appearance and both languages
 * (buttons.spec.ts, appearance.spec.ts).
 */

async function openPlayground(page: Page, language: "en" | "ar" = "en") {
  await page.goto("/preview");
  // Waits by count, not `toBeVisible` (see buttons.spec.ts).
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  }
}

/** The first specimen with this title in the slider's section. */
function specimen(page: Page, title: string): Locator {
  return page
    .locator("#slider figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

/** Whether the point lies on the element or inside it. */
async function hits(page: Page, element: Locator, x: number, y: number): Promise<boolean> {
  const handle = await element.elementHandle();
  return page.evaluate(
    ([target, px, py]) => {
      const found = document.elementFromPoint(px, py);
      return found !== null && target instanceof Element && target.contains(found);
    },
    [handle, x, y] as const,
  );
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not drawn");
  return found;
}

test.describe("slider", () => {
  test("steps with the keyboard, writing its value as it goes", async ({ page }) => {
    await openPlayground(page);
    const slider = specimen(page, "With a label and a value");
    await centerInView(slider);
    const thumb = slider.getByRole("slider", { name: "Cards per session" });
    const value = slider.locator(".eulen-slider-value");
    await expect(value).toHaveText("20");
    await thumb.focus();
    await thumb.press("ArrowRight");
    await expect(thumb).toHaveAttribute("aria-valuenow", "21");
    await expect(value).toHaveText("21");
    await thumb.press("PageDown");
    await expect(thumb).toHaveAttribute("aria-valuenow", "11");
    await thumb.press("End");
    await expect(value).toHaveText("50");
    await thumb.press("Home");
    await expect(thumb).toHaveAttribute("aria-valuenow", "5");
  });

  test("moves to a press on its track, and its thumb answers to 44 × 44 px", async ({ page }) => {
    await openPlayground(page);
    const slider = specimen(page, "With a label and a value");
    await centerInView(slider);
    const control = slider.locator(".eulen-slider-control");
    const track = await box(slider.locator(".eulen-slider-track"));
    await page.mouse.click(track.x + track.width - 1, track.y + track.height / 2);
    await expect(slider.getByRole("slider")).toHaveAttribute("aria-valuenow", "50");

    const thumb = slider.locator(".eulen-slider-thumb");
    const drawn = await box(thumb);
    expect(drawn.height).toBe(20);
    const cx = drawn.x + drawn.width / 2;
    const cy = drawn.y + drawn.height / 2;
    for (const [x, y] of [
      [cx, cy - 21.5],
      [cx, cy + 21.5],
    ] as const) {
      expect(await hits(page, control, x, y)).toBe(true);
    }
  });

  test("keeps a range's thumbs apart, each named for its end", async ({ page }) => {
    await openPlayground(page);
    const range = specimen(page, "Range");
    await centerInView(range);
    const low = range.getByRole("slider", { name: "Pages to read, minimum" });
    const high = range.getByRole("slider", { name: "Pages to read, maximum" });
    await expect(range.locator(".eulen-slider-value")).toHaveText("40–120");
    await low.focus();
    await low.press("End");
    expect(Number(await low.getAttribute("aria-valuenow"))).toBeLessThan(120);
    await expect(high).toHaveAttribute("aria-valuenow", "120");
  });

  test("fills from the right in Arabic, where the arrow toward the end raises the value", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const slider = specimen(page, "مع عنوان وقيمة");
    await centerInView(slider);
    const track = await box(slider.locator(".eulen-slider-track"));
    const fill = await box(slider.locator(".eulen-slider-indicator"));
    expect(Math.abs(fill.x + fill.width - (track.x + track.width))).toBeLessThan(1);
    await expect(slider.locator(".eulen-slider-value")).toHaveText("٢٠");

    const thumb = slider.getByRole("slider");
    const before = await box(slider.locator(".eulen-slider-thumb"));
    await thumb.focus();
    await thumb.press("ArrowLeft");
    await expect(thumb).toHaveAttribute("aria-valuenow", "21");
    const after = await box(slider.locator(".eulen-slider-thumb"));
    expect(after.x).toBeLessThan(before.x);
  });

  test("runs from the bottom up when vertical", async ({ page }) => {
    await openPlayground(page);
    const vertical = specimen(page, "Vertical");
    await centerInView(vertical);
    const session = vertical.locator(".eulen-slider").first();
    const thumb = session.getByRole("slider", { name: "Session length" });
    await expect(thumb).toHaveAttribute("aria-orientation", "vertical");
    const before = await box(session.locator(".eulen-slider-thumb"));
    await thumb.focus();
    await thumb.press("ArrowUp");
    await expect(thumb).toHaveAttribute("aria-valuetext", "30 minutes");
    const after = await box(session.locator(".eulen-slider-thumb"));
    expect(after.y).toBeLessThan(before.y);
  });

  test("writes values as units, percentages and words, read as they are shown", async ({
    page,
  }) => {
    await openPlayground(page);
    const format = specimen(page, "Format and value");
    await centerInView(format);
    await expect(format.getByRole("slider", { name: "Session length" })).toHaveAttribute(
      "aria-valuetext",
      "25 minutes",
    );
    await expect(format.getByRole("slider", { name: "Text size" })).toHaveAttribute(
      "aria-valuetext",
      "125%",
    );
    const difficulty = format.getByRole("slider", { name: "Quiz difficulty" });
    await expect(difficulty).toHaveAttribute("aria-valuetext", "Medium");
    await difficulty.focus();
    await difficulty.press("ArrowRight");
    await expect(difficulty).toHaveAttribute("aria-valuetext", "Hard");
  });

  test("the controlled slider sizes the text, and resets it", async ({ page }) => {
    await openPlayground(page);
    const controlled = specimen(page, "Controlled");
    await centerInView(controlled);
    const sample = controlled.locator(".pg-text-sample");
    const before = await sample.evaluate((element) => getComputedStyle(element).fontSize);
    const reset = controlled.getByRole("button", { name: "Reset text size" });
    await expect(reset).toBeDisabled();
    const thumb = controlled.getByRole("slider", { name: "Text size" });
    await thumb.focus();
    await thumb.press("PageUp");
    await expect(thumb).toHaveAttribute("aria-valuetext", "150%");
    expect(await sample.evaluate((element) => getComputedStyle(element).fontSize)).not.toBe(before);
    await reset.click();
    await expect(thumb).toHaveAttribute("aria-valuetext", "100%");
  });

  test("cannot be reached or moved when disabled", async ({ page }) => {
    await openPlayground(page);
    const disabled = specimen(page, "Disabled");
    await centerInView(disabled);
    const thumb = disabled.getByRole("slider", { name: "Cards per session" });
    await expect(thumb).toBeDisabled();
    const track = await box(disabled.locator(".eulen-slider-track").first());
    await page.mouse.click(track.x + track.width - 1, track.y + track.height / 2);
    await expect(thumb).toHaveAttribute("aria-valuenow", "20");
  });
});
