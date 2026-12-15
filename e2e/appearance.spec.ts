import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground, playgroundShown } from "./playground";
import { wcagViolations } from "./axe";

/**
 * The playground's appearance controls: each of the four approved appearances (06-color.md) applies its
 * exact values whatever the device prefers, and passes WCAG 2.2 AA in both languages.
 */

interface Expected {
  background: string;
  text: string;
  success: string;
  failure: string;
}

const APPEARANCES: {
  name: string;
  appearance: "Light" | "Dark";
  contrast: "Standard" | "High";
  /** The device is set to the opposite, so only the control can explain the result. */
  device: "light" | "dark";
  expected: Expected;
}[] = [
  {
    name: "light (Ivory)",
    appearance: "Light",
    contrast: "Standard",
    device: "dark",
    expected: {
      background: "rgb(250, 249, 247)",
      text: "rgb(31, 30, 27)",
      success: "rgb(43, 116, 64)",
      failure: "rgb(186, 43, 40)",
    },
  },
  {
    name: "dark",
    appearance: "Dark",
    contrast: "Standard",
    device: "light",
    expected: {
      background: "rgb(23, 22, 19)",
      text: "rgb(250, 249, 247)",
      success: "rgb(118, 207, 138)",
      failure: "rgb(246, 133, 122)",
    },
  },
  {
    name: "light, high contrast",
    appearance: "Light",
    contrast: "High",
    device: "dark",
    expected: {
      background: "rgb(250, 249, 247)",
      text: "rgb(17, 15, 12)",
      success: "rgb(17, 81, 38)",
      failure: "rgb(138, 22, 22)",
    },
  },
  {
    name: "dark, high contrast",
    appearance: "Dark",
    contrast: "High",
    device: "light",
    expected: {
      background: "rgb(10, 9, 7)",
      text: "rgb(250, 249, 247)",
      success: "rgb(156, 230, 171)",
      failure: "rgb(251, 183, 175)",
    },
  },
];

const ARABIC: Record<string, string> = {
  Light: "فاتح",
  Dark: "داكن",
  Standard: "عادي",
  High: "مرتفع",
  "Export a summary": "تصدير ملخّص",
  "Export that fails": "تصدير يتعذّر إتمامه",
};

async function choose(page: Page, language: "en" | "ar", label: string) {
  const name = language === "ar" ? (ARABIC[label] ?? label) : label;
  const button = page.getByRole("button", { name, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

test.describe("appearance", () => {
  test("opens in light (Ivory) even when the device prefers dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", contrast: "more" });
    await page.goto("/preview");
    await playgroundShown(page);
    await expect(page.getByRole("button", { name: "Light", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("button", { name: "Standard" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(250, 249, 247)");
  });

  for (const { name, appearance, contrast, device, expected } of APPEARANCES) {
    test(`${name}: approved colors and no WCAG 2.2 AA violations, in English and Arabic`, async ({
      page,
    }) => {
      // Scans the whole playground four times (two languages, the toast stack collapsed and entered), so
      // its time grows with every section the playground gains: 90 s ran out under four workers on
      // 2026-12-03, with the Tabs and Bar Chart sections added. Four minutes leaves room for more.
      test.setTimeout(240_000);
      await page.emulateMedia({ colorScheme: device });
      for (const language of ["en", "ar"] as const) {
        await page.goto("/preview");
        await playgroundShown(page);
        if (language === "ar") {
          await page.getByRole("button", { name: "العربية" }).click();
          await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
        }
        await choose(page, language, appearance);
        await choose(page, language, contrast);

        const pick = (label: string) => (language === "ar" ? (ARABIC[label] ?? label) : label);
        await page.getByRole("button", { name: pick("Export that fails") }).click();
        await page.getByRole("button", { name: pick("Export a summary") }).click();
        const failure = page.locator('.eulen-toast-badge[data-status="failure"]');
        const success = page.locator('.eulen-toast-badge[data-status="success"]');
        await expect(failure).toHaveCount(1, { timeout: 5000 });
        await expect(success).toHaveCount(1, { timeout: 5000 });

        await expect(page.locator("body")).toHaveCSS("background-color", expected.background);
        await expect(page.locator(".pg")).toHaveCSS("color", expected.text);
        await expect(page.locator(".eulen-toast").first()).toHaveCSS(
          "background-color",
          expected.background,
        );
        await expect(failure).toHaveCSS("background-color", expected.failure);
        await expect(success).toHaveCSS("background-color", expected.success);

        // Collapsed, then with the stack entered (F6), where every control is exposed.
        expect(await wcagViolations(page)).toEqual([]);
        await page.keyboard.press("F6");
        await expect(page.locator(".eulen-toast-viewport")).toBeFocused();
        expect(await wcagViolations(page)).toEqual([]);
      }
    });
  }

  test("switches by keyboard and keeps the choice while toasts are open", async ({ page }) => {
    await page.goto("/preview");
    await playgroundShown(page);
    await page.getByRole("button", { name: "Export that fails" }).click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toHaveCount(1, {
      timeout: 5000,
    });

    const dark = page.getByRole("button", { name: "Dark", exact: true });
    await dark.focus();
    await page.keyboard.press("Enter");
    await expect(dark).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
    await expect(page.locator(".eulen-toast").first()).toHaveCSS(
      "background-color",
      "rgb(23, 22, 19)",
    );

    const high = page.getByRole("button", { name: "High", exact: true });
    await high.focus();
    await page.keyboard.press("Space");
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "more");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 9, 7)");
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toHaveCount(1);
  });
});

/** How a chosen item is drawn: its own system colors, kept from the system's text backplate. */
async function drawn(item: Locator) {
  await expect(item).toBeVisible();
  return item.evaluate((element) => {
    const style = getComputedStyle(element);
    return { adjust: style.forcedColorAdjust, color: style.color, fill: style.backgroundColor };
  });
}

test.describe("forced colors", () => {
  // The backplate is Canvas: under HighlightText on a Highlight fill, the item's words would vanish.
  test("keeps the words of a chosen time, day, row and segment", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "forced colors are emulated in Chromium only");
    await page.emulateMedia({ forcedColors: "active" });
    await openPlayground(page, "en", { section: "time-picker" });
    const chosen = [];

    await page.locator("#time-picker").getByRole("button", { name: "Time, 9:00 AM" }).click();
    chosen.push(
      await drawn(
        page.getByRole("listbox", { name: "Minute" }).getByRole("option", { selected: true }),
      ),
    );
    await page.keyboard.press("Escape");

    await page
      .locator("#date-picker")
      // One holding a date ("Exam day, Dec 18, 2026"), not the empty one.
      .getByRole("button", { name: /^Exam day, [A-Z][a-z]{2} \d/u })
      .first()
      .click();
    chosen.push(await drawn(page.locator(".eulen-calendar-day[data-selected]").first()));
    await page.keyboard.press("Escape");

    await page.locator("#data-table tbody tr").first().getByRole("checkbox").click();
    chosen.push(await drawn(page.locator("#data-table tbody tr[data-selected] > td").nth(1)));

    await page.locator("#dropdown").getByRole("button", { name: "Reading" }).first().click();
    chosen.push(await drawn(page.locator(".eulen-menu-segment[data-checked]").first()));

    for (const item of chosen) expect(item.adjust).toBe("none");
    // One pair of system colors for every chosen item.
    expect(new Set(chosen.map((item) => `${item.color} on ${item.fill}`)).size).toBe(1);
  });
});
