/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The switch in the design playground (docs/design/components/Switch.md), in Chromium, Firefox and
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

/** The first specimen with this title in the switch's section. */
function specimen(page: Page, title: string): Locator {
  return page
    .locator("#switch figure.pg-specimen")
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

/** The thumb's horizontal center, once its move has settled. */
async function thumbCenter(control: Locator): Promise<number> {
  const thumb = control.locator(".eulen-switch-thumb");
  await thumb.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const box = await thumb.boundingBox();
  if (!box) throw new Error("no thumb");
  return box.x + box.width / 2;
}

test.describe("switch", () => {
  test("draws tracks 16, 20 and 24 px tall, and a switch alone answers to 44 × 44 px", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "Sizes");
    await centerInView(sizes);
    // By class, not by role and name: in Playwright's Firefox, collecting several elements named
    // through `aria-labelledby` crashes the page (bisected 2026-12-02, the Checkbox's rows too).
    // Their names are tested in Switch.test.tsx.
    const alone = sizes.locator(".eulen-switch");
    const heights = await alone.evaluateAll((all) =>
      all.map((control) => control.getBoundingClientRect().height),
    );
    expect(heights).toEqual([16, 16, 20, 20, 24, 24]);

    // The small switch without a label: 21.5 px from its center, above and below, is still the switch.
    const small = alone.nth(1);
    const box = await small.boundingBox();
    if (!box) throw new Error("no switch");
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    for (const [x, y] of [
      [cx, cy - 21.5],
      [cx, cy + 21.5],
    ] as const) {
      expect(await hits(page, small, x, y)).toBe(true);
    }
    await expect(small).not.toBeChecked();
    await page.mouse.click(cx, cy + 21.5);
    await expect(small).toBeChecked();
  });

  test("turns on and off from its label and the keyboard, its thumb travelling to the end", async ({
    page,
  }) => {
    await openPlayground(page);
    const states = specimen(page, "States");
    await centerInView(states);
    const control = states.getByRole("switch").first();
    await expect(control).not.toBeChecked();
    const off = await thumbCenter(control);

    await states.getByText("Study reminders").first().click();
    await expect(control).toBeChecked();
    expect(await thumbCenter(control)).toBeGreaterThan(off);

    await control.press("Space");
    await expect(control).not.toBeChecked();
    expect(await thumbCenter(control)).toBe(off);
  });

  test("lands with the bounce, and moves at once with reduced motion", async ({ page }) => {
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      await page.emulateMedia({ reducedMotion });
      await openPlayground(page);
      const control = specimen(page, "With a label and a description").getByRole("switch");
      await centerInView(control);
      const motion = await control.locator(".eulen-switch-thumb").evaluate((thumb) => {
        const style = getComputedStyle(thumb);
        return { timing: style.transitionTimingFunction, duration: style.transitionDuration };
      });
      if (reducedMotion === "reduce") {
        expect(motion.duration.split(",").every((value) => value.trim() === "0s")).toBe(true);
      } else {
        expect(motion.timing).toContain("cubic-bezier(0.34, 1.36, 0.64, 1)");
        expect(motion.duration).not.toBe("0s");
      }
    }
  });

  test("travels toward the left in Arabic", async ({ page }) => {
    await openPlayground(page, "ar");
    const states = specimen(page, "الحالات");
    await centerInView(states);
    const control = states.getByRole("switch").first();
    const off = await thumbCenter(control);
    await control.click();
    await expect(control).toBeChecked();
    expect(await thumbCenter(control)).toBeLessThan(off);
  });

  test("cannot be changed when disabled or read only", async ({ page }) => {
    await openPlayground(page);
    const states = specimen(page, "States");
    await centerInView(states);
    const switches = states.getByRole("switch");
    const disabled = switches.nth(2);
    const readOnly = switches.nth(4);
    await expect(disabled).toHaveAttribute("aria-disabled", "true");
    await expect(readOnly).toHaveAttribute("aria-readonly", "true");
    await disabled.click({ force: true });
    await readOnly.click();
    await expect(disabled).not.toBeChecked();
    await expect(readOnly).not.toBeChecked();
  });

  test("the controlled switch shows and hides the card's answer", async ({ page }) => {
    await openPlayground(page);
    const controlled = specimen(page, "Controlled");
    await centerInView(controlled);
    await expect(controlled.getByText("The answer is hidden.")).toHaveCount(1);
    await controlled.getByRole("switch", { name: "Show answers" }).click();
    await expect(controlled.getByText("Chemical energy, stored as sugar.")).toHaveCount(1);
  });

  test("in a form, says what is missing, then saves", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "In a form");
    await centerInView(form);
    const replies = form.getByRole("switch", { name: "Replies to my notes" });
    await replies.click();
    await expect(replies).not.toBeChecked();
    await form.getByRole("button", { name: "Save privacy settings" }).click();
    await expect(
      form.getByText("Choose at least one email, or turn off emails in Settings."),
    ).toHaveCount(1);
    await expect(form.locator("fieldset")).toHaveAttribute("data-invalid", "");

    await form.getByRole("switch", { name: "A weekly summary" }).click();
    await expect(form.locator("fieldset")).not.toHaveAttribute("data-invalid");
    await form.getByRole("button", { name: "Save privacy settings" }).click();
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Privacy settings saved" }),
    ).toHaveCount(1);
  });
});
