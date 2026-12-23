/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground } from "./playground";
import { settle } from "./settle";

/**
 * The Segmented Control and the Search field in the design playground
 * (docs/design/components/SegmentedControl.md, SearchField.md), in Chromium, Firefox and WebKit. The
 * whole playground's scans, in every appearance, cover them too (appearance.spec.ts).
 */

// WebKit takes several seconds to load the playground on a slow machine (tabs-bar-chart.spec.ts).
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

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not on screen");
  return found;
}

/** Whether a point 21 px above and below a control's middle still answers as that control. */
async function answersIn44(control: Locator): Promise<boolean> {
  return control.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [-21, 21].every((offset) => {
      const hit = document.elementFromPoint(left + width / 2, top + height / 2 + offset);
      return hit !== null && element.contains(hit);
    });
  });
}

/** The color an element is painted on itself. */
async function ground(element: Locator): Promise<string> {
  return element.evaluate((node) => getComputedStyle(node).backgroundColor);
}

/** Everything in a section that reaches past the window's sides. */
async function overflowing(section: Locator): Promise<string[]> {
  return section.evaluate((element) => {
    const width = document.documentElement.clientWidth;
    return [...element.querySelectorAll<HTMLElement>("*")]
      .filter((child) => {
        const found = child.getBoundingClientRect();
        return found.width > 0 && (found.right > width + 1 || found.left < -1);
      })
      .map((child) => child.className);
  });
}

const LIVE = { en: "Changes what is beside it", ar: "يغيّر ما بجانبه" } as const;
const WORDS = { en: "With words", ar: "مع كلمات" } as const;

test.describe("segmented control", () => {
  for (const language of ["en", "ar"] as const) {
    test(`the pill glides to the choice and lands on it, and the page follows (${language})`, async ({
      page,
    }) => {
      await openPlayground(page, language);
      const live = specimen(page, "segmented-control", LIVE[language]);
      await centerInView(live);
      const segments = live.getByRole("radio");
      const pill = live.locator(".eulen-segmented-indicator");
      const before = await live.locator("p").last().textContent();
      await segments.nth(2).click();
      await expect(segments.nth(2)).toBeChecked();
      await expect(live.locator("p").last()).not.toHaveText(before ?? "");
      await expect(pill).toHaveCSS("transition-duration", /0\.3s/);
      await settle(live);
      const chosen = await box(segments.nth(2));
      const placed = await box(pill);
      for (const side of ["x", "y", "width", "height"] as const) {
        expect(Math.abs(placed[side] - chosen[side])).toBeLessThanOrEqual(1);
      }
      // One shared width, and the first choice at the reading start.
      const first = await box(segments.first());
      expect(Math.abs(first.width - chosen.width)).toBeLessThanOrEqual(1);
      expect(first.x < chosen.x).toBe(language === "en");
    });
  }

  test("moves and chooses with the arrow keys in the reading direction", async ({ page }) => {
    await openPlayground(page, "ar");
    const live = specimen(page, "segmented-control", LIVE.ar);
    await centerInView(live);
    const segments = live.getByRole("radio");
    await segments.first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(segments.nth(1)).toBeFocused();
    await expect(segments.nth(1)).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(segments.first()).toBeChecked();
  });

  test("answers in a 44 px band at every size", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "segmented-control", "Sizes");
    await centerInView(sizes);
    const segments = await sizes.getByRole("radio", { name: "Oldest" }).all();
    expect(segments).toHaveLength(3);
    for (const segment of segments) expect(await answersIn44(segment)).toBe(true);
  });

  test("moves the pill at once when motion is reduced", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    const live = specimen(page, "segmented-control", LIVE.en);
    await centerInView(live);
    await expect(live.locator(".eulen-segmented-indicator")).toHaveCSS("transition-duration", "0s");
    await expect(live.getByRole("radio").first()).toHaveCSS("transition-duration", "0s");
  });

  test("tells the choice apart by its own ground, in forced colors where the browser has them", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await openPlayground(page);
    const live = specimen(page, "segmented-control", LIVE.en);
    await centerInView(live);
    // Only some engines emulate forced colors: there the segment itself is selected and the pill goes;
    // elsewhere the pill is still what marks the choice.
    const forced = await page.evaluate(() => matchMedia("(forced-colors: active)").matches);
    await expect(live.locator(".eulen-segmented-indicator")).toHaveCSS(
      "display",
      forced ? "none" : "block",
    );
    const segments = live.getByRole("radio");
    expect((await ground(segments.first())) !== (await ground(segments.nth(1)))).toBe(forced);
  });
});

test.describe("search field", () => {
  for (const language of ["en", "ar"] as const) {
    test(`Clear sits inside the field's end, answers in 44 px, and keeps the focus (${language})`, async ({
      page,
    }) => {
      await openPlayground(page, language);
      const example = specimen(page, "search-field", WORDS[language]);
      await centerInView(example);
      const field = example.getByRole("searchbox");
      const clear = example.getByRole("button");
      const shell = await box(example.locator(".eulen-text-field"));
      const button = await box(clear);
      const atEnd =
        language === "en" ? shell.x + shell.width - (button.x + button.width) : button.x - shell.x;
      // As far from the end as from the edges above and below.
      expect(Math.abs(atEnd - (button.y - shell.y))).toBeLessThanOrEqual(1);
      expect(await answersIn44(clear)).toBe(true);
      await clear.click();
      await expect(field).toHaveValue("");
      await expect(field).toBeFocused();
      await expect(clear).toHaveCount(0);
      // The field keeps its size when Clear goes.
      const after = await box(example.locator(".eulen-text-field"));
      expect(after.height).toBeCloseTo(shell.height, 0);
      expect(after.width).toBeCloseTo(shell.width, 0);
    });
  }

  test("clears on Escape and stays ready for other words", async ({ page }) => {
    await openPlayground(page);
    const example = specimen(page, "search-field", WORDS.en);
    await centerInView(example);
    const field = example.getByRole("searchbox");
    await field.focus();
    await page.keyboard.press("Escape");
    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await page.keyboard.type("cell");
    await expect(example.getByRole("button", { name: "Clear text" })).toBeVisible();
  });
});

for (const language of ["en", "ar"] as const) {
  test(`both fit a 320 px wide screen and pass WCAG 2.2 AA (${language})`, async ({
    page,
    browserName,
  }) => {
    test.slow();
    await guardFirefoxAriaReflection(page, browserName);
    await page.setViewportSize({ width: 320, height: 720 });
    await openPlayground(page, language);
    for (const id of ["#segmented-control", "#search-field"]) {
      const section = page.locator(id);
      await centerInView(section);
      expect(await overflowing(section)).toEqual([]);
    }
    expect(await wcagViolations(page, [], ["#segmented-control", "#search-field"])).toEqual([]);
  });
}
