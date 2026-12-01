/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The number field in the design playground (docs/design/components/NumberField.md), in Chromium,
 * Firefox and WebKit. Its WCAG 2.2 AA scans run with the whole playground, in every appearance and
 * both languages (buttons.spec.ts, appearance.spec.ts).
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

/** The first specimen with this title in the number field's section. */
function specimen(page: Page, title: string): Locator {
  return page
    .locator("#number-field figure.pg-specimen")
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

/** Selects the field's text and types over it. */
async function retype(field: Locator, text: string) {
  await field.click();
  await field.press("ControlOrMeta+a");
  await field.pressSequentially(text);
}

test.describe("number field", () => {
  test("draws at 32, 36 and 48 px, and each button answers to 44 × 44 px", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "Sizes");
    await centerInView(sizes);
    const shells = sizes.locator(".eulen-number-field");
    const heights = await shells.evaluateAll((all) =>
      all.map((shell) => shell.getBoundingClientRect().height),
    );
    expect(heights).toEqual([32, 36, 48]);

    // The small field's button is drawn 22 px wide; 21.5 px from its center is still the button.
    const increase = shells.first().getByRole("button", { name: "Increase" });
    const box = await increase.boundingBox();
    if (!box) throw new Error("no button");
    expect(box.height).toBe(22);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    for (const [x, y] of [
      [cx, cy - 21.5],
      [cx, cy + 21.5],
    ] as const) {
      expect(await hits(page, increase, x, y)).toBe(true);
    }
    const field = shells.first().getByRole("spinbutton");
    await expect(field).toHaveValue("20");
    await page.mouse.click(cx, cy - 21.5);
    await expect(field).toHaveValue("21");
  });

  test("steps with its buttons and the keyboard, and rests a button at the end of the range", async ({
    page,
  }) => {
    await openPlayground(page);
    const range = specimen(page, "With a range");
    await centerInView(range);
    const field = range.getByRole("spinbutton", { name: "Cards per session" });
    await range.getByRole("button", { name: "Increase" }).click();
    await expect(field).toHaveValue("21");
    await range.getByRole("button", { name: "Decrease" }).click();
    await expect(field).toHaveValue("20");

    await field.focus();
    await field.press("ArrowUp");
    await expect(field).toHaveValue("21");
    await field.press("Shift+ArrowDown");
    await expect(field).toHaveValue("11");
    await field.press("End");
    await expect(field).toHaveValue("50");
    await expect(field).toHaveAttribute("aria-valuenow", "50");
    await expect(range.getByRole("button", { name: "Increase" })).toHaveAttribute(
      "data-disabled",
      "",
    );
  });

  test("reads Western digits and separators in Arabic, and shows Arabic-Indic once left", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const hours = specimen(page, "بأي من نظامَي الأرقام").getByRole("spinbutton", {
      name: "ساعات المذاكرة هذا الأسبوع",
    });
    await centerInView(hours);
    await retype(hours, "12.5");
    await hours.press("Tab");
    await expect(hours).toHaveValue("١٢٫٥");
    await expect(hours).toHaveAttribute("aria-valuenow", "12.5");

    const range = specimen(page, "مع نطاق");
    const cards = range.getByRole("spinbutton", { name: "عدد البطاقات في كل جلسة" });
    await retype(cards, "1,234");
    await cards.press("Tab");
    await expect(cards).toHaveValue("٥٠");
    await expect(range.locator("output")).toHaveText("تغيّر إلى ٥٠، وهو الحد الأقصى المسموح.");
  });

  test("puts − at the inline start and + at the inline end, mirrored in Arabic", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const range = specimen(page, "مع نطاق");
    await centerInView(range);
    const [decrease, field, increase] = await Promise.all([
      range.getByRole("button", { name: "إنقاص" }).boundingBox(),
      range.getByRole("spinbutton").boundingBox(),
      range.getByRole("button", { name: "زيادة" }).boundingBox(),
    ]);
    if (!decrease || !field || !increase) throw new Error("no field");
    expect(decrease.x).toBeGreaterThan(field.x);
    expect(field.x).toBeGreaterThan(increase.x);
  });

  test("presses its button to a smaller scale, and not at all with reduced motion", async ({
    page,
  }) => {
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      await page.emulateMedia({ reducedMotion });
      await openPlayground(page);
      const increase = specimen(page, "With a range").getByRole("button", { name: "Increase" });
      await centerInView(increase);
      const box = await increase.boundingBox();
      if (!box) throw new Error("no button");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      const scale = await increase.evaluate((element) => getComputedStyle(element).scale);
      await page.mouse.up();
      if (reducedMotion === "reduce") expect(scale).toBe("none");
      else expect(scale).not.toBe("none");
    }
  });

  test("puts the page's number into a sentence", async ({ page }) => {
    await openPlayground(page);
    const controlled = specimen(page, "Controlled");
    await centerInView(controlled);
    await expect(controlled.getByText("The quiz will have 10 questions.")).toHaveCount(1);
    await controlled.getByRole("button", { name: "Decrease" }).click();
    await expect(controlled.getByText("The quiz will have 9 questions.")).toHaveCount(1);
  });

  test("in a form, says what is missing, then saves", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "In a form");
    await centerInView(form);
    const goal = form.getByRole("spinbutton", { name: "Daily study goal, in minutes" });
    await form.getByRole("button", { name: "Save goal" }).click();
    await expect(goal).toHaveAttribute("aria-invalid", "true");
    await expect(goal).toBeFocused();
    await expect(goal).toHaveAccessibleDescription(
      "From 5 to 240. Enter how many minutes a day you want to study.",
    );

    await retype(goal, "45");
    await expect(goal).not.toHaveAttribute("aria-invalid");
    await form.getByRole("button", { name: "Save goal" }).click();
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Daily goal set to 45 minutes" }),
    ).toHaveCount(1);
  });
});
