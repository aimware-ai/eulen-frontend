/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { WCAG_TAGS } from "./axe";

/**
 * Tabs and the Bar Chart in the design playground (docs/design/components/Tabs.md, BarChart.md), in
 * Chromium, Firefox and WebKit. The whole playground's WCAG 2.2 AA scans, in every appearance and both
 * languages, cover them too (buttons.spec.ts, appearance.spec.ts).
 */

// WebKit takes several seconds to load the playground and to re-render it for a new language or
// appearance on a slow machine (4 to 9 s on main as well, measured 2026-12-03): its tests get the slow
// budget (set here: a conditional `test.slow` at file level did not apply, checked 2026-12-03). The
// other browsers keep the default.
test.beforeEach(({ browserName }) => {
  if (browserName === "webkit") test.setTimeout(test.info().timeout * 3);
});

async function openPlayground(page: Page, language: "en" | "ar" = "en") {
  await page.goto("/preview");
  // Waits by count, not `toBeVisible` (see buttons.spec.ts).
  // WebKit on a slow machine takes several seconds to start the playground.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1, { timeout: 15_000 });
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl", { timeout: 15_000 });
  }
}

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

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not on screen");
  return found;
}

/**
 * What the summary line shows now (the summary, or the reading that takes its place): the figure (its
 * exact value, not its rolling strips) and its label.
 */
async function readout(chart: Locator): Promise<string> {
  return chart.locator(".eulen-bar-chart-summary").evaluate((summary) => {
    const shown = summary.querySelector(".eulen-bar-chart-layer:not([data-hidden])");
    const figure = shown?.querySelector(".eulen-bar-chart-figure, .eulen-bar-chart-readings");
    const exact = figure?.querySelector(".eulen-visually-hidden") ?? figure;
    const label = shown?.querySelector(".eulen-bar-chart-figure-label");
    return `${exact?.textContent ?? ""} · ${label?.textContent ?? ""}`;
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

test.describe("tabs", () => {
  for (const language of ["en", "ar"] as const) {
    test(`the indicator glides to the chosen tab and lands on it (${language})`, async ({
      page,
    }) => {
      await openPlayground(page, language);
      const variants = specimen(page, "tabs", language === "en" ? "Variants" : "الأنماط");
      await centerInView(variants);
      for (const variant of ["segmented", "line"]) {
        const tabs = variants.locator(`.eulen-tabs[data-variant="${variant}"]`);
        const indicator = tabs.locator(".eulen-tabs-indicator");
        const third = tabs.getByRole("tab").nth(2);
        await third.click();
        // It travels on motion.toggle, 300 ms.
        await expect(indicator).toHaveCSS("transition-duration", /0\.3s/);
        await settle(page);
        const tabBox = await box(third);
        const indicatorBox = await box(indicator);
        expect(Math.abs(indicatorBox.x - tabBox.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(indicatorBox.width - tabBox.width)).toBeLessThanOrEqual(1);
        if (variant === "segmented") {
          expect(Math.abs(indicatorBox.y - tabBox.y)).toBeLessThanOrEqual(1);
        } else {
          // A 2 px line under the tab.
          expect(Math.round(indicatorBox.height)).toBe(2);
          expect(indicatorBox.y).toBeGreaterThan(tabBox.y + tabBox.height - 1);
        }
        await expect(tabs.getByRole("tabpanel")).toBeVisible();
      }
    });
  }

  test("follows the reading direction with the arrow keys, and Home and End", async ({ page }) => {
    await openPlayground(page, "ar");
    const variants = specimen(page, "tabs", "الأنماط");
    await centerInView(variants);
    const tabs = variants.locator(".eulen-tabs").first().getByRole("tab");
    await tabs.first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("End");
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    // The next tab sits to the left in Arabic.
    expect((await box(tabs.nth(1))).x).toBeLessThan((await box(tabs.first())).x);
  });

  test("answers anywhere in a 44 px band around each tab, at every size", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "tabs", "Sizes");
    await centerInView(sizes);
    for (const tab of await sizes.getByRole("tab", { name: "Sources" }).all()) {
      const found = await box(tab);
      const center = found.x + found.width / 2;
      for (const y of [found.y + found.height / 2 - 21, found.y + found.height / 2 + 21]) {
        const hit = await page.evaluate(
          ([x, top]) =>
            document.elementFromPoint(x ?? 0, top ?? 0)?.closest('[role="tab"]')?.textContent,
          [center, y],
        );
        expect(hit).toBe("Sources");
      }
    }
    // Stacked tabs cannot share a band: each is a 44 px row.
    const vertical = specimen(page, "tabs", "Vertical");
    for (const tab of await vertical.getByRole("tab").all()) {
      expect((await box(tab)).height).toBeGreaterThanOrEqual(44);
    }
  });

  for (const language of ["en", "ar"] as const) {
    test(`a long list scrolls, keeps the chosen tab in view, and scrolls by its buttons (${language})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await openPlayground(page, language);
      const overflow = specimen(page, "tabs", language === "en" ? "Overflow" : "الفائض");
      await centerInView(overflow);
      const tabs = overflow.locator(".eulen-tabs").first();
      const list = tabs.getByRole("tablist");
      const active = tabs.getByRole("tab", { selected: true });
      const listBox = await box(list);
      const activeBox = await box(active);
      expect(activeBox.x).toBeGreaterThanOrEqual(listBox.x);
      expect(activeBox.x + activeBox.width).toBeLessThanOrEqual(listBox.x + listBox.width);
      // Neither scroll button covers the chosen tab.
      for (const button of await tabs.locator(".eulen-tabs-scroll").all()) {
        const buttonBox = await box(button);
        const apart =
          buttonBox.x + buttonBox.width <= activeBox.x + 1 ||
          buttonBox.x >= activeBox.x + activeBox.width - 1;
        expect(apart).toBe(true);
      }
      // The button at the start scrolls back toward the first chapter, and its chevron points there.
      const back = tabs.locator('.eulen-tabs-scroll[data-edge="start"]');
      const chevron = back.locator(".eulen-tabs-scroll-icon");
      await expect(chevron).toHaveCSS("scale", language === "ar" ? "-1 1" : "none");
      const first = tabs.getByRole("tab").first();
      const before = (await box(first)).x;
      await back.click();
      await expect.poll(async () => Math.abs((await box(first)).x - before)).toBeGreaterThan(40);
      // Buttons are for the pointer: the keyboard reaches every tab with the arrows instead.
      await expect(back).toHaveAttribute("tabindex", "-1");
    });
  }

  test("mirrors a directional icon in Arabic and leaves the others as they are", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const icons = specimen(page, "tabs", "مع أيقونات");
    await centerInView(icons);
    const svgs = icons.locator(".eulen-tab-icon svg");
    await expect(svgs.nth(0)).toHaveCSS("scale", "-1 1");
    await expect(svgs.nth(1)).toHaveCSS("scale", "none");
    await expect(svgs.nth(2)).toHaveCSS("scale", "none");
  });

  test("moves the indicator at once when motion is reduced", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    const variants = specimen(page, "tabs", "Variants");
    await centerInView(variants);
    await expect(variants.locator(".eulen-tabs-indicator").first()).toHaveCSS(
      "transition-duration",
      "0s",
    );
  });
});

test.describe("bar chart", () => {
  test("a new period dims the bars while it loads, then rolls the total and eases the bars", async ({
    page,
  }) => {
    await openPlayground(page);
    const periods = specimen(page, "bar-chart", "With period controls");
    await centerInView(periods);
    const chart = periods.locator(".eulen-bar-chart");
    // The status line sits beside the figure, outside its aria-busy.
    const status = periods.getByRole("status");
    // A week is counted in minutes; a month in hours (the page changes the format with the period).
    expect(await readout(chart)).toBe("540 min · Total this week");
    await expect(chart.getByRole("listitem")).toHaveCount(7);

    // Arrows move, Enter chooses (a new period may load).
    await chart.getByRole("tab", { name: "Week" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(chart.getByRole("tab", { name: "Week" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(chart).toHaveAttribute("aria-busy", "true");
    await expect(status).toHaveText("Loading");
    await expect(chart.getByRole("listitem")).toHaveCount(5);
    await expect(chart).not.toHaveAttribute("aria-busy");
    await expect(status).toHaveText("Total this month: 33.25 hr");
    await expect(chart.getByRole("listitem").first()).toHaveAccessibleName(
      "Week of November 2: 6.5 hr",
    );
    // The bars ease to their heights on motion.resize, 240 ms.
    await expect(chart.locator(".eulen-bar-chart-bar").first()).toHaveCSS(
      "transition-duration",
      /0\.24s/,
    );
  });

  test("shows a bar's value where the total stands, by pointer and by keyboard", async ({
    page,
  }) => {
    await openPlayground(page);
    const limit = specimen(page, "bar-chart", "At the limit");
    await centerInView(limit);
    const chart = limit.locator(".eulen-bar-chart");
    await expect.poll(() => readout(chart)).toBe("31 · Average a day");
    const wednesday = chart.getByRole("listitem").nth(2);
    await wednesday.locator(".eulen-bar-chart-track").hover();
    await expect.poll(() => readout(chart)).toBe("50 · Wednesday, December 2");
    await page.mouse.move(0, 0);
    await expect.poll(() => readout(chart)).toBe("31 · Average a day");

    await wednesday.focus();
    await expect(wednesday).toHaveAccessibleName("Wednesday, December 2: 50, at the limit");
    await page.keyboard.press("ArrowRight");
    await expect(chart.getByRole("listitem").nth(3)).toBeFocused();
    await expect.poll(() => readout(chart)).toBe("41 · Thursday, December 3");
    await expect(chart.getByText("Reached the limit of 50")).toBeVisible();
  });

  test("runs from the start edge in Arabic, in Arabic-Indic digits", async ({ page }) => {
    await openPlayground(page, "ar");
    const limit = specimen(page, "bar-chart", "عند الحد");
    await centerInView(limit);
    const bars = limit.getByRole("listitem");
    // Monday, the first day, stands at the right.
    expect((await box(bars.first())).x).toBeGreaterThan((await box(bars.last())).x);
    expect(await readout(limit.locator(".eulen-bar-chart"))).toBe("٣١ · المتوسط في اليوم");
    await expect(bars.nth(2)).toHaveAccessibleName(/٥٠/);
  });

  test("draws its bars in the first series and its tracks pale, in each appearance", async ({
    page,
  }) => {
    await openPlayground(page);
    const limit = specimen(page, "bar-chart", "At the limit");
    await centerInView(limit);
    const bar = limit.locator(".eulen-bar-chart-bar").first();
    const track = limit.locator(".eulen-bar-chart-track").first();
    await expect(bar).toHaveCSS("background-color", "rgb(0, 53, 208)");
    await expect(track).toHaveCSS("background-color", "rgb(239, 236, 232)");
    await expect(track).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(bar).toHaveCSS("background-color", "rgb(79, 144, 245)");
    await page.getByRole("button", { name: "High", exact: true }).click();
    // With more contrast the brand lifts, and each track gains a visible rule.
    await expect(bar).toHaveCSS("background-color", "rgb(134, 158, 252)");
    await expect(track).toHaveCSS("border-top-color", "rgb(179, 177, 171)");
  });

  test("changes values at once when motion is reduced", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    const rolling = specimen(page, "bar-chart", "Rolling numbers");
    await centerInView(rolling);
    await expect(rolling.locator(".eulen-bar-chart-bar").first()).toHaveCSS(
      "transition-duration",
      "0s",
    );
    await expect(rolling.locator(".eulen-rolling-strip").first()).toHaveCSS(
      "transition-duration",
      "0s",
    );
    // The reading takes the summary's place at once, both ways.
    for (const layer of await rolling.locator(".eulen-bar-chart-layer").all()) {
      await expect(layer).toHaveCSS("transition-duration", "0s");
    }
    await rolling.getByRole("button", { name: "Log 45 minutes" }).click();
    await expect(rolling.getByRole("status")).toHaveText("Total this week: 9.75 hr");
  });

  test("shows an honest empty state with a next step, and a loading line, with no bars", async ({
    page,
  }) => {
    await openPlayground(page);
    const empty = specimen(page, "bar-chart", "Empty");
    await centerInView(empty);
    await expect(empty.getByRole("listitem")).toHaveCount(0);
    await expect(empty.getByRole("button", { name: "Start a session" })).toBeVisible();
    const loading = specimen(page, "bar-chart", "Loading");
    await centerInView(loading);
    const first = loading.locator(".eulen-bar-chart").first();
    await expect(first).toHaveAttribute("aria-busy", "true");
    await expect(first.getByRole("listitem")).toHaveCount(0);
    await loading.getByRole("switch", { name: "Loading" }).click();
    await expect(first.getByRole("listitem")).toHaveCount(7);
  });

  test("reads every series of a comparison by keyboard, beside a key, in the series' colors", async ({
    page,
  }) => {
    await openPlayground(page);
    const comparison = specimen(page, "bar-chart", "Comparison");
    await centerInView(comparison);
    const chart = comparison.locator(".eulen-bar-chart");
    const days = chart.getByRole("list", { name: "Study time" }).getByRole("listitem");
    await days.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(days.nth(1)).toBeFocused();
    await expect(days.nth(1)).toHaveAccessibleName(
      "Tuesday, December 1. This week: 0.75 hr, Last week: 1.5 hr",
    );
    await expect.poll(() => readout(chart)).toBe("0.75 hr1.5 hr · Tuesday, December 1");
    await expect(chart.locator(".eulen-bar-chart-key li")).toHaveText(["This week", "Last week"]);
    const bars = days.nth(1).locator(".eulen-bar-chart-bar");
    await expect(bars.nth(0)).toHaveCSS("background-color", "rgb(0, 53, 208)");
    await expect(bars.nth(1)).toHaveCSS("background-color", "rgb(211, 100, 149)");
    // Grouped bars stand 2 px apart, on the page rather than on a track.
    const tracks = days.nth(1).locator(".eulen-bar-chart-track");
    await expect(tracks.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const gap =
      (await box(tracks.nth(1))).x -
      ((await box(tracks.nth(0))).x + (await box(tracks.nth(0))).width);
    expect(Math.round(gap)).toBe(2);
  });

  for (const language of ["en", "ar"] as const) {
    test(`grows values below zero down from the zero line, with the sign where the language puts it (${language})`, async ({
      page,
    }) => {
      await openPlayground(page, language);
      const signed = specimen(page, "bar-chart", language === "en" ? "Below zero" : "تحت الصفر");
      await centerInView(signed);
      await settle(page);
      const chart = signed.locator(".eulen-bar-chart");
      const tuesday = chart.locator(".eulen-bar-chart-column").nth(1);
      await expect(tuesday).toHaveAccessibleName(
        language === "en" ? "Tuesday, December 1: -0.75 hr" : /١ ديسمبر: .*٠٫٧٥/,
      );
      const zero = (await box(tuesday.locator(".eulen-bar-chart-baseline"))).y;
      const monday = chart.locator(".eulen-bar-chart-column").nth(0);
      // Each side of the zero line clips its bar: Tuesday's hangs from the line, Monday's stands on it.
      const downSide = await box(tuesday.locator('[data-side="down"]'));
      const upSide = await box(monday.locator('[data-side="up"]'));
      expect(Math.abs(downSide.y - zero)).toBeLessThanOrEqual(1);
      expect(Math.abs(upSide.y + upSide.height - zero)).toBeLessThanOrEqual(1);
      const below = await box(tuesday.locator('[data-side="down"] .eulen-bar-chart-bar'));
      const above = await box(monday.locator('[data-side="up"] .eulen-bar-chart-bar'));
      expect(below.y + below.height - zero).toBeGreaterThan(10);
      expect(zero - above.y).toBeGreaterThan(10);
      // The summary's sign sits before the digits in reading order: left in English, right in Arabic.
      const drawn = chart.locator(".eulen-bar-chart-summary .eulen-rolling-number-drawn");
      const sign = await box(drawn.locator(":scope > span").first());
      const digits = await box(drawn.locator(".eulen-rolling-number-run"));
      if (language === "en") expect(sign.x + sign.width).toBeLessThanOrEqual(digits.x + 1);
      else expect(sign.x).toBeGreaterThanOrEqual(digits.x + digits.width - 1);
    });
  }

  test("draws a missing value as an empty outline and reads it as no data", async ({ page }) => {
    await openPlayground(page);
    const missing = specimen(page, "bar-chart", "Missing values");
    await centerInView(missing);
    const chart = missing.locator(".eulen-bar-chart");
    const tuesday = chart.getByRole("listitem").nth(1);
    await expect(tuesday).toHaveAccessibleName("Tuesday, December 1: no data");
    await expect(tuesday.locator(".eulen-bar-chart-track")).toHaveCSS("border-top-style", "dashed");
    await expect(chart.getByRole("listitem").nth(2).locator(".eulen-bar-chart-track")).toHaveCSS(
      "border-top-style",
      "solid",
    );
    await tuesday.focus();
    await expect.poll(() => readout(chart)).toBe("No data · Tuesday, December 1");
    // The page's ticks: quarters of the full score.
    await expect(chart.locator(".eulen-bar-chart-tick .eulen-visually-hidden")).toHaveText([
      "0%",
      "25%",
      "50%",
      "75%",
      "100%",
    ]);
  });

  test("says when values could not load, and recovers through Try again", async ({ page }) => {
    await openPlayground(page);
    const failed = specimen(page, "bar-chart", "Couldn’t load");
    await centerInView(failed);
    const chart = failed.locator(".eulen-bar-chart");
    const status = failed.getByRole("status");
    await expect(
      chart.getByText("Your study time couldn’t load. Check your connection, then try again."),
    ).toBeVisible();
    await expect(chart.getByRole("listitem")).toHaveCount(0);
    await chart.getByRole("button", { name: "Try again" }).click();
    await expect(status).toHaveText("Loading");
    await expect(chart.getByRole("listitem")).toHaveCount(7);
    await expect(status).toHaveText("Total this week: 9 hr");
  });

  test("never cuts a long name short, at any size", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openPlayground(page);
    const long = specimen(page, "bar-chart", "Long names and large numbers");
    await centerInView(long);
    const chart = long.locator(".eulen-bar-chart");
    for (const size of ["100%", "200%"]) {
      await page.evaluate((root) => {
        document.documentElement.style.fontSize = root;
      }, size);
      const clipped = await chart
        .locator(".eulen-bar-chart-label")
        .evaluateAll((labels) =>
          labels
            .filter((label) => label.scrollWidth > label.clientWidth + 1)
            .map((label) => label.textContent),
        );
      expect(clipped).toEqual([]);
    }
    await expect(chart.getByRole("listitem").nth(1)).toHaveAccessibleName(
      "Modern world history: 1,240,800",
    );
    await expect(chart.locator(".eulen-bar-chart-tick .eulen-visually-hidden").last()).toHaveText(
      "5M",
    );
  });
});

test("both sections fit a 320 px wide screen with no sideways scroll, in both languages", async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 720 });
  await openPlayground(page);
  for (const language of ["en", "ar"] as const) {
    if (language === "ar") {
      await page.getByRole("button", { name: "العربية" }).click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl", { timeout: 15_000 });
    }
    for (const id of ["tabs", "bar-chart"]) {
      await centerInView(page.locator(`#${id}`));
      // Only a list that scrolls on purpose (overflowing tabs, many bars) may hold wider content.
      const outside = await page.locator(`#${id}`).evaluate((element) => {
        const width = document.documentElement.clientWidth;
        return [...element.querySelectorAll<HTMLElement>("*")]
          .filter((child) => !child.closest(".eulen-tabs-list, .eulen-bar-chart-bars"))
          .filter((child) => {
            const found = child.getBoundingClientRect();
            return found.width > 0 && (found.right > width + 1 || found.left < -1);
          })
          .map((child) => child.className);
      });
      expect(outside).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
});

// Every appearance is scanned by the whole-playground scans (appearance.spec.ts); these cover both
// languages section by section, as cards.spec.ts does.
for (const language of ["en", "ar"] as const) {
  test(`both sections pass WCAG 2.2 AA (${language})`, async ({ page }) => {
    test.slow();
    await openPlayground(page, language);
    for (const id of ["tabs", "bar-chart"]) {
      await centerInView(page.locator(`#${id}`));
      await settle(page);
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .include(`#${id}`)
        .analyze();
      expect({ id, violations: results.violations }).toEqual({ id, violations: [] });
    }
  });
}
