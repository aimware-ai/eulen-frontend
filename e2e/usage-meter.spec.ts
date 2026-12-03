/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { WCAG_TAGS } from "./axe";

/**
 * The Usage Meter in the design playground (docs/design/components/UsageMeter.md), in Chromium,
 * Firefox and WebKit. The whole playground's WCAG 2.2 AA scans, in every appearance and both
 * languages, cover it too (buttons.spec.ts, appearance.spec.ts).
 */

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts).
test.beforeEach(({ browserName }) => {
  if (browserName === "webkit") test.setTimeout(test.info().timeout * 3);
});

async function openPlayground(page: Page, language: "en" | "ar" = "en") {
  await page.goto("/preview");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1, { timeout: 15_000 });
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl", { timeout: 15_000 });
  }
}

function specimen(page: Page, title: string): Locator {
  return page
    .locator("#usage-meter figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not on screen");
  return found;
}

/** What the headline says: the figure's exact value (not its rolling strips) and the words beside it. */
async function headline(meter: Locator): Promise<string> {
  return meter.locator(".eulen-usage-meter-summary").evaluate((summary) => {
    const figure = summary.querySelector(".eulen-usage-meter-figure");
    const exact = figure?.querySelector(".eulen-visually-hidden") ?? figure;
    const words = summary.querySelector(".eulen-usage-meter-of");
    return `${exact?.textContent ?? ""} · ${words?.textContent ?? ""}`;
  });
}

/** Waits for every finite animation and transition on the page to finish. */
async function settle(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

test("reads the allowance, its parts, its pace and its caps", async ({ page }) => {
  await openPlayground(page);
  const full = specimen(page, "Parts, pace and daily use");
  await centerInView(full);
  const meter = full.getByRole("meter", { name: "Credits" });
  await expect(meter).toHaveAttribute(
    "aria-valuetext",
    "6,200 of 10,000 credits (62%), 3,800 credits left",
  );
  await expect(full.getByText("Plus plan · Resets in 13 days")).toBeVisible();
  await expect(full.getByText("At this pace you run out around Dec 14")).toBeVisible();
  await expect(full.getByRole("meter", { name: "Study groups" })).toHaveAttribute(
    "aria-valuetext",
    "4 of 5, Almost full",
  );
  await expect(full.getByText("12 · Unlimited")).toBeVisible();
  await expect(full.getByRole("button", { name: "Compare plans" })).toBeVisible();
});

test("using credits rolls the figures, warns once and changes the next step", async ({ page }) => {
  await openPlayground(page);
  const full = specimen(page, "Parts, pace and daily use");
  await centerInView(full);
  const card = full.locator(".eulen-usage-meter");
  await full.getByRole("button", { name: "Use 1,500 credits" }).click();
  await expect.poll(() => headline(card)).toBe("7,700 · of 10,000 credits");
  await full.getByRole("button", { name: "Use 1,500 credits" }).click();
  await expect(card).toHaveAttribute("data-status", "near");
  await expect(full.getByRole("status")).toHaveText("Close to the end of your allowance");
  await full.getByRole("button", { name: "Use 1,500 credits" }).click();
  await expect(card).toHaveAttribute("data-status", "over");
  await expect(full.getByRole("status")).toHaveText("Over your allowance by 700 credits");
  // Credits are offered only once the allowance is used up.
  await expect(full.getByRole("button", { name: "Add credits" })).toBeVisible();
  await settle(page);
  // The bar ends at the usage; the allowance's line stands where 10,000 is.
  const track = await box(card.locator(".eulen-usage-meter-track"));
  const line = await box(card.locator(".eulen-usage-meter-allowance"));
  expect((line.x - track.x) / track.width).toBeCloseTo(10_000 / 10_700, 1);
});

test("shows the part pointed at where the figure stands, and a day by pointer and keyboard", async ({
  page,
}) => {
  await openPlayground(page);
  const full = specimen(page, "Parts, pace and daily use");
  await centerInView(full);
  const card = full.locator(".eulen-usage-meter");
  await full.getByText("Council", { exact: true }).hover();
  await expect.poll(() => headline(card)).toBe("1,054 · Council · 17%");
  await page.mouse.move(0, 0);
  await expect.poll(() => headline(card)).toBe("6,200 · of 10,000 credits");

  const header = card.locator(".eulen-usage-meter-history-header");
  const days = full.getByRole("list", { name: /^Each day/ }).getByRole("listitem");
  await days.first().focus();
  await expect(header).toHaveText(/Monday, November 16\s*186 credits/);
  await page.keyboard.press("End");
  await expect(days.last()).toBeFocused();
  await expect(header).toHaveText(/Not yet/);
});

test("a new period dims the values while it loads, then follows it", async ({ page }) => {
  await openPlayground(page);
  const periods = specimen(page, "Day, week and month");
  await centerInView(periods);
  const card = periods.locator(".eulen-usage-meter");
  await expect(periods.getByText("Plus plan · Resets in 4 days")).toBeVisible();
  await periods.getByRole("button", { name: "Day", exact: true }).click();
  await expect(card).toHaveAttribute("aria-busy", "true");
  await expect(card).not.toHaveAttribute("aria-busy");
  await expect(periods.getByText("Plus plan · Resets in 12 hours")).toBeVisible();
  await expect(periods.getByRole("list", { name: /^Each hour/ }).getByRole("listitem")).toHaveCount(
    24,
  );
  // 187 by noon of a 400 allowance lands at 374: on pace.
  await expect(periods.getByText("On pace for 374 credits")).toBeVisible();
});

test("runs from the start edge in Arabic, in Arabic-Indic digits", async ({ page }) => {
  await openPlayground(page, "ar");
  const full = specimen(page, "الأجزاء والمعدل والاستخدام اليومي");
  await centerInView(full);
  const card = full.locator(".eulen-usage-meter");
  const track = await box(card.locator(".eulen-usage-meter-track"));
  // The bar fills from the right: the first part, drawn from the start edge and slid into place,
  // begins 2,976 credits in from the right edge of the track.
  await settle(page);
  const chat = await box(card.locator('[data-part-id="chat"]'));
  expect((chat.x - track.x) / track.width).toBeCloseTo(1 - 2976 / 10_000, 1);
  await expect(full.getByRole("meter", { name: "الأرصدة" })).toHaveAttribute(
    "aria-valuetext",
    /^٦٬٢٠٠ من أصل/,
  );
  const days = full.getByRole("list", { name: /^كل يوم/ }).getByRole("listitem");
  expect((await box(days.first())).x).toBeGreaterThan((await box(days.last())).x);
});

test("draws its parts in the chart series and a limit in warning, in each appearance", async ({
  page,
}) => {
  await openPlayground(page);
  const full = specimen(page, "Parts, pace and daily use");
  await centerInView(full);
  const card = full.locator(".eulen-usage-meter");
  const first = card.locator('[data-part-id="chat"]');
  const second = card.locator('[data-part-id="research"]');
  await expect(first).toHaveCSS("background-color", "rgb(0, 53, 208)");
  await expect(second).toHaveCSS("background-color", "rgb(211, 100, 149)");
  const pip = card.locator(".eulen-usage-meter-pip[data-filled]").first();
  await expect(pip).toHaveCSS("background-color", "rgb(137, 87, 9)");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(first).toHaveCSS("background-color", "rgb(79, 144, 245)");
  await expect(second).toHaveCSS("background-color", "rgb(195, 81, 141)");
  await page.getByRole("button", { name: "High", exact: true }).click();
  await expect(card.locator(".eulen-usage-meter-track")).toHaveCSS(
    "border-top-color",
    "rgb(179, 177, 171)",
  );
});

test("changes values at once when motion is reduced", async ({ page }) => {
  await openPlayground(page);
  await page.getByRole("button", { name: "Reduced", exact: true }).click();
  const over = specimen(page, "Over the allowance");
  await centerInView(over);
  const card = over.locator(".eulen-usage-meter");
  await expect(card.locator(".eulen-usage-meter-segment").first()).toHaveCSS(
    "transition-duration",
    "0s",
  );
  await over.getByRole("button", { name: "Use 600 credits" }).click();
  await expect(card).toHaveAttribute("data-status", "over");
  await expect(card.locator(".eulen-usage-meter-crossing")).toHaveCSS("animation-name", "none");
});

test("holds the place of values still loading", async ({ page }) => {
  await openPlayground(page);
  const loading = specimen(page, "Loading");
  await centerInView(loading);
  const [first, second] = [
    loading.locator(".eulen-usage-meter").first(),
    loading.locator(".eulen-usage-meter").last(),
  ];
  await expect(first).toHaveAttribute("aria-busy", "true");
  await expect(first.getByRole("meter")).toHaveCount(0);
  await expect(second).toHaveAttribute("data-pending", "");
  await loading.getByRole("switch", { name: "Loading" }).click();
  await expect(first.getByRole("meter")).toHaveCount(1);
  await expect(second).not.toHaveAttribute("data-pending");
});

test("fits a 320 px wide screen with no sideways scroll, in both languages", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 720 });
  await openPlayground(page);
  for (const language of ["en", "ar"] as const) {
    if (language === "ar") {
      await page.getByRole("button", { name: "العربية" }).click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl", { timeout: 15_000 });
    }
    await centerInView(page.locator("#usage-meter"));
    // Bars slide inside the capsules that clip them; only what is outside a clip may not overflow.
    const outside = await page.locator("#usage-meter").evaluate((element) => {
      const width = document.documentElement.clientWidth;
      return [...element.querySelectorAll<HTMLElement>("*")]
        .filter(
          (child) =>
            !child.closest(
              ".eulen-usage-meter-track, .eulen-usage-meter-marks, .eulen-usage-meter-limit-track, .eulen-usage-meter-column, .eulen-visually-hidden",
            ),
        )
        .filter((child) => {
          const found = child.getBoundingClientRect();
          return found.width > 0 && (found.right > width + 1 || found.left < -1);
        })
        .map((child) => child.className);
    });
    expect(outside).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
});

for (const language of ["en", "ar"] as const) {
  test(`passes WCAG 2.2 AA (${language})`, async ({ page }) => {
    test.slow();
    await openPlayground(page, language);
    await centerInView(page.locator("#usage-meter"));
    await settle(page);
    const results = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      .include("#usage-meter")
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
