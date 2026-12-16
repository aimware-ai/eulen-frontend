/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { rem } from "./scale";

/**
 * The slider in the design playground (docs/design/components/Slider.md), in Chromium, Firefox and
 * WebKit. Its WCAG 2.2 AA scans run with the whole playground, in every appearance and both languages
 * (buttons.spec.ts, appearance.spec.ts).
 */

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

/** The thumb's computed `scale`: "none" at rest. */
async function scale(thumb: Locator): Promise<string> {
  return thumb.evaluate((element) => getComputedStyle(element).scale);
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
    // The 1.25 rem capsule less its 3 px ring on each side, and half as long again.
    expect(drawn.height).toBeCloseTo(rem(1.25) - 6, 0);
    expect(drawn.width).toBeCloseTo((rem(1.25) - 6) * 1.5, 0);
    const cx = drawn.x + drawn.width / 2;
    const cy = drawn.y + drawn.height / 2;
    for (const [x, y] of [
      [cx, cy - 21.5],
      [cx, cy + 21.5],
      [cx - 21.5, cy],
      [cx + 21.5, cy],
    ] as const) {
      expect(await hits(page, control, x, y)).toBe(true);
    }
  });

  test("draws a capsule as tall as the switch, its thumb a rounded rectangle inside it at both ends", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "Sizes");
    await centerInView(sizes);
    const sliders = sizes.locator(".eulen-slider");
    await expect(sliders).toHaveCount(3);
    // The capsule in rem; the thumb its height less the 3 px ring (hairlines, unscaled) on each side.
    for (const [index, capsuleRem] of [1, 1.25, 1.5].entries()) {
      const height = rem(capsuleRem);
      const thumbSize = height - 6;
      const thumbLength = thumbSize * 1.5;
      const thumbRadius = thumbSize * 0.35;
      const slider = sliders.nth(index);
      const control = slider.locator(".eulen-slider-control");
      const track = await box(slider.locator(".eulen-slider-track"));
      expect(track.height).toBeCloseTo(height, 0);
      const input = slider.getByRole("slider");
      for (const key of ["Home", "End"] as const) {
        await input.focus();
        await input.press(key);
        const thumb = await box(slider.locator(".eulen-slider-thumb"));
        const capsule = await box(control);
        expect(thumb.height).toBeCloseTo(thumbSize, 0);
        // Half as long again as it is tall, its corners curved but not round to the middle.
        expect(thumb.width).toBeCloseTo(thumbLength, 0);
        const radius = await slider
          .locator(".eulen-slider-thumb")
          .evaluate((element) => parseFloat(getComputedStyle(element).borderTopLeftRadius));
        expect(radius).toBeCloseTo(thumbRadius, 1);
        // A 1 px edge and a 2 px inset around the thumb, at the capsule's end as across it.
        expect(thumb.y - track.y).toBeCloseTo(3, 0);
        const gap =
          key === "Home" ? thumb.x - capsule.x : capsule.x + capsule.width - thumb.x - thumb.width;
        expect(gap).toBeCloseTo(3, 0);
      }
    }
  });

  test("settles only the thumb being moved, and not with reduced motion", async ({ page }) => {
    await openPlayground(page);
    const range = specimen(page, "Range");
    await centerInView(range);
    const [low, high] = [0, 1].map((index) => range.locator(".eulen-slider-thumb").nth(index));

    // A press on the track past the high thumb, then a drag: the high thumb moves and settles.
    const dragFromTrack = async () => {
      const at = await box(high!);
      await page.mouse.move(at.x + at.width / 2 + 40, at.y + at.height / 2);
      await page.mouse.down();
      await page.mouse.move(at.x + at.width / 2 + 80, at.y + at.height / 2, { steps: 4 });
    };

    await dragFromTrack();
    await expect.poll(() => scale(high!)).toBe("0.9");
    expect(await scale(low!)).toBe("none");
    await page.mouse.up();
    await expect.poll(() => scale(high!)).toBe("none");

    // A press on a thumb itself settles it before it moves.
    const at = await box(low!);
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await expect.poll(() => scale(low!)).toBe("0.9");
    expect(await scale(high!)).toBe("none");
    await page.mouse.up();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await dragFromTrack();
    await expect(range.locator(".eulen-slider")).toHaveAttribute("data-dragging", "");
    expect(await scale(high!)).toBe("1");
    await page.mouse.up();
  });

  test("its rail, fill and thumb stand 3:1 apart from what they meet, in every appearance", async ({
    page,
  }) => {
    // Colors change at once, so each appearance is measured as it lands.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlayground(page);
    const slider = specimen(page, "With a label and a value");
    await centerInView(slider);
    const measure = () =>
      slider.locator(".eulen-slider").evaluate((root) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        // Any CSS color, as sRGB channels, through the canvas.
        const channels = (color: string) => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          return Array.from(context.getImageData(0, 0, 1, 1).data.subarray(0, 3));
        };
        const luminance = (color: string) => {
          const [r, g, b] = channels(color).map((value) => {
            const c = value / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const ratio = (a: string, b: string) => {
          const [hi, lo] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
          return (hi! + 0.05) / (lo! + 0.05);
        };
        const capsule = getComputedStyle(root.querySelector(".eulen-slider-track")!, "::before");
        const fill = getComputedStyle(
          root.querySelector(".eulen-slider-indicator")!,
        ).backgroundColor;
        const thumb = getComputedStyle(root.querySelector(".eulen-slider-thumb")!).backgroundColor;
        const ground = getComputedStyle(document.documentElement).getPropertyValue(
          "--color-background",
        );
        return {
          edge: ratio(capsule.borderTopColor, ground),
          fill: ratio(fill, ground),
          fillOnRail: ratio(fill, capsule.backgroundColor),
          thumb: ratio(thumb, fill),
        };
      });

    for (const [appearance, contrast] of [
      ["Light", "Standard"],
      ["Dark", "Standard"],
      ["Light", "High"],
      ["Dark", "High"],
    ] as const) {
      await page.getByRole("button", { name: appearance, exact: true }).click();
      await page.getByRole("button", { name: contrast, exact: true }).click();
      const ratios = await measure();
      for (const [pair, value] of Object.entries(ratios)) {
        expect(value, `${appearance}, ${contrast}: ${pair}`).toBeGreaterThanOrEqual(3);
      }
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
    // Where the two thumbs meet, a 1 px line of the fill's ink parts them.
    const parting = await range.locator(".eulen-slider").evaluate((root) => ({
      fill: getComputedStyle(root.querySelector(".eulen-slider-indicator")!).backgroundColor,
      shadows: Array.from(
        root.querySelectorAll(".eulen-slider-thumb"),
        (thumb) => getComputedStyle(thumb).boxShadow,
      ),
    }));
    expect(parting.shadows).toEqual([
      `${parting.fill} 0px 0px 0px 1px`,
      `${parting.fill} 0px 0px 0px 1px`,
    ]);
  });

  test("fills from the right in Arabic, where the arrow toward the end raises the value", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const slider = specimen(page, "مع عنوان وقيمة");
    await centerInView(slider);
    // The capsule spans the control; the fill starts at its right end.
    const capsule = await box(slider.locator(".eulen-slider-control"));
    const fill = await box(slider.locator(".eulen-slider-indicator"));
    expect(Math.abs(fill.x + fill.width - (capsule.x + capsule.width))).toBeLessThan(1);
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
    // Upright, the thumb lies along the track: as long as it is tall.
    expect(before.width).toBeCloseTo(rem(1.25) - 6, 0);
    expect(before.height).toBeCloseTo((rem(1.25) - 6) * 1.5, 0);
    const track = await box(session.locator(".eulen-slider-track"));
    expect(before.x - track.x).toBeCloseTo(3, 0);
    await thumb.focus();
    await thumb.press("ArrowUp");
    await expect(thumb).toHaveAttribute("aria-valuetext", "30 minutes");
    const after = await box(session.locator(".eulen-slider-thumb"));
    expect(after.y).toBeLessThan(before.y);
    // At either end the ring around it is as wide as across it.
    const capsule = await box(session.locator(".eulen-slider-control"));
    await thumb.press("End");
    const top = await box(session.locator(".eulen-slider-thumb"));
    expect(top.y - capsule.y).toBeCloseTo(3, 0);
    await thumb.press("Home");
    const bottom = await box(session.locator(".eulen-slider-thumb"));
    expect(capsule.y + capsule.height - bottom.y - bottom.height).toBeCloseTo(3, 0);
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
