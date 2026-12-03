/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";

/**
 * The Split Bar in the design playground (docs/design/components/SplitBar.md), in Chromium, Firefox and
 * WebKit. The whole playground's WCAG 2.2 AA scans, in every appearance and both languages, cover it
 * too (appearance.spec.ts).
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
    .locator("#split-bar figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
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

/** Where a part's own stretch lies across its bar, as shares of the bar's width from the left edge. */
async function stretch(bar: Locator, id: string): Promise<{ left: number; right: number }> {
  return bar.evaluate((element, partId) => {
    const box = element.getBoundingClientRect();
    const part = element.querySelector<HTMLElement>(`[data-segment-id="${partId}"]`);
    if (!part) throw new Error(`no part ${partId}`);
    const width = Number(part.style.getPropertyValue("--width"));
    const end = Number(part.style.getPropertyValue("--end"));
    const own = part.getBoundingClientRect();
    // The part's layer ends where the part ends; its own stretch is the last `width` of the bar.
    const rtl = getComputedStyle(element).direction === "rtl";
    const endAt = (rtl ? own.left : own.right) - box.left;
    const startAt = endAt + (rtl ? 1 : -1) * width * box.width;
    return {
      left: Math.min(startAt, endAt) / box.width,
      right: Math.max(startAt, endAt) / box.width,
      end,
    };
  }, id);
}

const readout = (bar: Locator) => bar.locator(".eulen-split-bar-readout-slot");

test("reads every part, its share, its value and the total", async ({ page }) => {
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  const list = full.getByRole("list", { name: "Study time by course", exact: true });
  await expect(list).toHaveAccessibleDescription("Total hours: 23.5 hr");
  await expect(list.getByRole("listitem")).toHaveCount(6);
  await expect(list.getByRole("listitem").first()).toHaveAccessibleName(
    "Cell Biology: 40.4%, 9.5 hr of 23.5 hr",
  );
  const legend = full.getByRole("list", { name: "Parts of Study time by course" });
  await expect(legend.getByRole("button")).toHaveCount(6);
  await expect(legend.getByRole("button", { name: /Calculus/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("pointing at a part reads it above the bar and widens it until its name fits", async ({
  page,
}) => {
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  const bar = full.locator(".eulen-split-bar-bar");
  const chemistry = bar.locator('[data-segment-id="chemistry"]');
  await expect(chemistry).toHaveAttribute("data-fit", "share");
  const before = await stretch(bar, "chemistry");
  const barBox = await bar.boundingBox();
  if (!barBox) throw new Error("bar not on screen");
  await page.mouse.move(
    barBox.x + ((before.left + before.right) / 2) * barBox.width,
    barBox.y + barBox.height / 2,
  );
  await expect(chemistry).toHaveAttribute("data-active", "");
  await expect(readout(full)).toHaveText("Organic Chemistry27.7%6.5 hr of 23.5 hr");
  await expect(chemistry).toHaveAttribute("data-fit", "full");
  await settle(page);
  const after = await stretch(bar, "chemistry");
  expect(after.left).toBeLessThanOrEqual(before.left + 0.001);
  expect(after.right).toBeGreaterThan(before.right);
  await page.mouse.move(0, 0);
  await expect(chemistry).not.toHaveAttribute("data-active");
  await expect(readout(full)).toContainText("Total hours");
});

test("the legend turns a part off and on, the rest stretch, and the total follows", async ({
  page,
}) => {
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  const bar = full.locator(".eulen-split-bar-bar");
  const legend = full.getByRole("list", { name: "Parts of Study time by course" });
  const biology = legend.getByRole("button", { name: /Cell Biology/ });
  await biology.click();
  await expect(biology).toHaveAttribute("aria-pressed", "false");
  await expect(biology).toContainText("Off");
  await expect(full.getByRole("status")).toHaveText("Cell Biology hidden. Total hours: 14 hr");
  await expect(
    full.getByRole("list", { name: "Study time by course", exact: true }),
  ).toHaveAccessibleDescription("Total hours: 14 hr");
  await expect(legend.getByRole("button", { name: /Organic Chemistry/ })).toContainText("46.4%");
  await settle(page);
  // Chemistry now starts the bar.
  expect((await stretch(bar, "chemistry")).left).toBeCloseTo(0, 2);
  await biology.click();
  await expect(biology).toHaveAttribute("aria-pressed", "true");
  await expect(full.getByRole("status")).toHaveText("Cell Biology shown. Total hours: 23.5 hr");
});

test("the keyboard reads each part in turn, with focus shown on the bar", async ({ page }) => {
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  const list = full.getByRole("list", { name: "Study time by course", exact: true });
  // From the last period button, Tab reaches the bar's one stop: its first part.
  await full.getByRole("button", { name: "Term" }).focus();
  await page.keyboard.press("Tab");
  await expect(list.locator('[data-segment-id="biology"]')).toBeFocused();
  await expect(list).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("ArrowRight");
  await expect(list.locator('[data-segment-id="chemistry"]')).toBeFocused();
  await page.keyboard.press("End");
  await expect(list.locator('[data-segment-id="writing"]')).toBeFocused();
  await expect(readout(full)).toHaveText("Academic Writing2.1%0.5 hr of 23.5 hr");
  // One tab stop: Tab leaves the bar for the legend.
  await page.keyboard.press("Tab");
  await expect(
    full.getByRole("list", { name: "Parts of Study time by course" }).getByRole("button").first(),
  ).toBeFocused();
});

test("a new period dims the bar while it loads, then moves each part to its new share", async ({
  page,
}) => {
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  const chart = full.locator("figure.eulen-split-bar");
  const calculus = chart.locator('[data-segment-id="calculus"]');
  await calculus.evaluate((element) => element.setAttribute("data-kept", ""));
  // The wait is short, so what the readout said while busy is recorded as it happens, not polled for.
  await chart.evaluate((element) => {
    new MutationObserver(() => {
      if (element.getAttribute("aria-busy") !== "true") return;
      const said = element.querySelector(".eulen-split-bar-readout-slot")?.textContent ?? "";
      // Written only when it changes: the write is itself a mutation this observer sees.
      if (element.getAttribute("data-busy-readout") !== said) {
        element.setAttribute("data-busy-readout", said);
      }
    }).observe(element, { attributes: true, subtree: true, childList: true, characterData: true });
  });
  await full.getByRole("button", { name: "Term" }).click();
  await expect(chart).not.toHaveAttribute("aria-busy");
  await expect(chart).toHaveAttribute("data-busy-readout", "Loading");
  await expect(full.getByRole("status")).toHaveText("Total hours: 364 hr");
  // The same element, moved to its new share.
  await expect(calculus).toHaveAttribute("data-kept", "");
  await expect(calculus).toHaveAccessibleName("Calculus: 19.5%, 71 hr of 364 hr");
});

test("in Arabic the bar runs from the right, in Arabic-Indic digits", async ({ page }) => {
  await openPlayground(page, "ar");
  const full = specimen(page, "أجزاء من كل");
  await centerInView(full);
  const bar = full.locator(".eulen-split-bar-bar");
  await settle(page);
  const first = await stretch(bar, "biology");
  expect(first.right).toBeCloseTo(1, 2);
  expect(first.left).toBeGreaterThan(0.5);
  await expect(bar.getByRole("listitem").first()).toHaveAccessibleName(
    /^أحياء الخلية: ٤٠٫٤٪؜?، ٩٫٥ س من أصل ٢٣٫٥ س$/u,
  );
  await bar.getByRole("listitem").first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(bar.locator('[data-segment-id="chemistry"]')).toBeFocused();
});

test("a long legend keeps its rest behind one button", async ({ page }) => {
  await openPlayground(page);
  const many = specimen(page, "Many parts");
  await centerInView(many);
  const legend = many.getByRole("list", { name: "Parts of Questions answered by topic" });
  await expect(legend.getByRole("button")).toHaveCount(7);
  await many.getByRole("button", { name: "Show 7 more" }).click();
  await expect(legend.getByRole("button")).toHaveCount(14);
  await expect(many.locator('[data-segment-id="respiration"]')).toHaveAttribute("data-round", "1");
});

test("states: loading, failed with a retry, empty, and every part hidden", async ({ page }) => {
  await openPlayground(page);
  const states = specimen(page, "Loading, failed, empty and hidden");
  await centerInView(states);
  const bars = states.locator("figure.eulen-split-bar");
  await expect(bars.nth(0)).toHaveAttribute("aria-busy", "true");
  await expect(bars.nth(1)).toHaveAttribute("aria-busy", "true");
  await expect(
    states.getByText("Your study time couldn’t load. Check your connection, then try again."),
  ).toBeVisible();
  await states.getByRole("button", { name: "Try again" }).click();
  await expect(
    bars.nth(2).getByRole("list", { name: "Study time by course", exact: true }),
  ).toBeVisible();
  await expect(states.getByRole("button", { name: "Start a session" })).toBeVisible();
  await expect(states.getByText("Every part is hidden", { exact: true })).toBeVisible();
  await states.getByRole("button", { name: "Show all" }).click();
  await expect(
    bars
      .nth(4)
      .getByRole("list", { name: "Study time by course", exact: true })
      .getByRole("listitem"),
  ).toHaveCount(6);
  // Words over a loading bar keep their full contrast; only the drawing pales.
  await states.getByRole("switch", { name: "Loading" }).click();
  await states.getByRole("switch", { name: "Loading" }).click();
  await expect(bars.nth(1).locator(".eulen-split-bar-share").first()).toHaveCSS("opacity", "1");
  // The legend does not dim: a swatch stays filled, never like the empty swatch of a part turned off.
  const swatch = bars
    .nth(1)
    .locator(".eulen-split-bar-legend-item .eulen-split-bar-swatch")
    .first();
  await expect(swatch).toHaveCSS("opacity", "1");
  // The same series' swatch in the first, idle bar: loading leaves the fill exactly as it is.
  const idle = await page
    .locator("#split-bar .eulen-split-bar-legend-item .eulen-split-bar-swatch")
    .first()
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  await expect(swatch).toHaveCSS("background-color", idle);
});

test("legend toggles are 44 px targets", async ({ page }) => {
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  for (const button of await full
    .getByRole("list", { name: "Parts of Study time by course" })
    .getByRole("button")
    .all()) {
    const found = await button.boundingBox();
    expect(found?.height).toBeGreaterThanOrEqual(44);
    expect(found?.width).toBeGreaterThanOrEqual(44);
  }
});

test("with reduced motion the parts move at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  await expect(full.locator('[data-segment-id="biology"]')).toHaveCSS("transition-duration", "0s");
});

test("in forced colors the parts are drawn in system colors", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "forced colors are emulated in Chromium only");
  await page.emulateMedia({ forcedColors: "active" });
  await openPlayground(page);
  const full = specimen(page, "Parts of a whole");
  await centerInView(full);
  const biology = full.locator('[data-segment-id="biology"]');
  const canvas = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "Canvas";
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  await expect(biology).toHaveCSS("background-color", canvas);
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
    await centerInView(page.locator("#split-bar"));
    // Parts slide inside the bar that clips them, and words are measured unseen; nothing else may
    // reach past the screen's edges.
    const outside = await page.locator("#split-bar").evaluate((element) => {
      const width = document.documentElement.clientWidth;
      return [...element.querySelectorAll<HTMLElement>("*")]
        .filter(
          (child) =>
            !child.closest(
              ".eulen-split-bar-bar, .eulen-split-bar-measure, .eulen-visually-hidden",
            ),
        )
        .filter((child) => {
          const box = child.getBoundingClientRect();
          return box.width > 0 && (box.left < -0.5 || box.right > width + 0.5);
        })
        .map((child) => child.className);
    });
    expect(outside).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
});

test("does no work at rest: no re-render, no resize callback, no motion but the loading rings", async ({
  page,
}) => {
  // Counts resize callbacks for the Split Bar's own elements, from before the page loads.
  await page.addInitScript(() => {
    Reflect.set(window, "splitBarResizes", 0);
    const Native = window.ResizeObserver;
    window.ResizeObserver = class extends Native {
      constructor(callback: ResizeObserverCallback) {
        super((entries, observer) => {
          if (entries.some((entry) => entry.target.closest("#split-bar"))) {
            Reflect.set(
              window,
              "splitBarResizes",
              Number(Reflect.get(window, "splitBarResizes")) + 1,
            );
          }
          callback(entries, observer);
        });
      }
    };
  });
  await openPlayground(page);
  await centerInView(page.locator("#split-bar"));
  await settle(page);
  const work = await page.locator("#split-bar").evaluate(async (section) => {
    const resizeBefore = Number(Reflect.get(window, "splitBarResizes"));
    let mutations = 0;
    const observer = new MutationObserver((records) => {
      mutations += records.length;
    });
    observer.observe(section, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
    await new Promise((resolve) => {
      window.setTimeout(resolve, 3000);
    });
    observer.disconnect();
    const moving = document
      .getAnimations()
      .filter((animation) => {
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
        return target instanceof Element && section.contains(target);
      })
      .filter((animation) => animation.playState === "running")
      .map((animation) =>
        animation.effect instanceof KeyframeEffect && animation.effect.target instanceof Element
          ? animation.effect.target.closest(".eulen-spinner")
            ? "spinner"
            : "other"
          : "other",
      );
    return {
      mutations,
      resize: Number(Reflect.get(window, "splitBarResizes")) - resizeBefore,
      moving,
    };
  });
  expect(work.mutations).toBe(0);
  expect(work.resize).toBe(0);
  // The States specimen opens loading: its two rings turn while it waits, and nothing else moves.
  expect(work.moving.filter((kind) => kind !== "spinner")).toEqual([]);
});

for (const language of ["en", "ar"] as const) {
  test(`has no WCAG 2.2 AA violations (${language})`, async ({ page, browserName }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, language);
    await centerInView(page.locator("#split-bar"));
    expect(await wcagViolations(page, [], ["#split-bar"])).toEqual([]);
  });
}
