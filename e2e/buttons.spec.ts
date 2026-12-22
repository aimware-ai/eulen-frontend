/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { wcagViolations } from "./axe";
import { expectRem, rem } from "./scale";

/** The button family in the design playground (docs/design/components/Button.md). */

/** The first specimen with this title, in page order (sections reuse titles such as "Sizes"). */
function specimen(page: Page, title: string): Locator {
  return page
    .locator("figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

test.describe("buttons", () => {
  test("draw at the specified sizes, as pills, with the variant colors", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "Sizes").locator(".eulen-button");
    const heights = await sizes.evaluateAll((buttons) =>
      buttons.map((b) => b.getBoundingClientRect().height),
    );
    // 1.75, 2, 2.25 and 3 rem; drawn on the layout grid, so to within half a pixel.
    expect(heights).toHaveLength(4);
    [1.75, 2, 2.25, 3].forEach((size, index) => expect(heights[index]).toBeCloseTo(rem(size), 0));

    const primary = specimen(page, "Variants").getByRole("button", { name: "Primary" });
    await expectRem(primary, "border-radius", 999);
    await expect(primary).toHaveCSS("background-color", "rgb(31, 30, 27)");
    await expect(primary).toHaveCSS("color", "rgb(250, 249, 247)");
    await expect(primary).toHaveCSS("font-weight", "600");
    await expect(specimen(page, "Variants").getByRole("button", { name: "Accent" })).toHaveCSS(
      "background-color",
      "rgb(0, 53, 208)",
    );
    await expect(specimen(page, "Variants").getByRole("button", { name: "Destructive" })).toHaveCSS(
      "background-color",
      "rgb(186, 43, 40)",
    );
  });

  test("answer to a 44 × 44 px target at every size", async ({ page }) => {
    await openPlayground(page);
    const xs = specimen(page, "Sizes").getByRole("button", { name: "Extra small" });
    await xs.scrollIntoViewIfNeeded();
    const box = await xs.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    // 21 px above and below the center are still the button, though it is drawn 1.75 rem tall.
    for (const y of [centerY - 21, centerY + 21]) {
      const hit = await page.evaluate(
        ([x, py]) =>
          document.elementFromPoint(x ?? 0, py ?? 0)?.closest(".eulen-button")?.textContent,
        [centerX, y],
      );
      expect(hit).toBe("Extra small");
    }

    const icon = page.locator("#icon-button .eulen-button[data-size='xs']").first();
    const iconBox = await icon.boundingBox();
    if (!iconBox) throw new Error("no icon button");
    expect(iconBox.width).toBeCloseTo(rem(1.75), 0);
    const hitBeside = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.closest(".eulen-button") !== null,
      [iconBox.x - 6, iconBox.y + iconBox.height / 2],
    );
    expect(hitBeside).toBe(true);
  });

  test("press down to 97% and release at once; reduced motion keeps the press still", async ({
    page,
  }) => {
    await openPlayground(page);
    const primary = specimen(page, "Variants").getByRole("button", { name: "Primary" });
    await primary.scrollIntoViewIfNeeded();
    await primary.hover();
    await page.mouse.down();
    await expect(primary).toHaveCSS("scale", "0.97");
    await page.mouse.up();
    await expect(primary).toHaveCSS("scale", "none");

    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    await primary.hover();
    await page.mouse.down();
    await expect(primary).toHaveCSS("scale", "none");
    await page.mouse.up();
  });

  test("loading keeps focus, announces its label and ignores repeated presses", async ({
    page,
  }) => {
    // The page's clock is held while the loading state is read, as the toast test does: the specimen's
    // work (1.6 s) must not finish first, as it did on a slow WebKit runner (CI run 47919021024) and once
    // in ten local runs, where the name was read as "Save changes" after the work had ended.
    await page.clock.install();
    await openPlayground(page);
    const button = specimen(page, "Loading").getByRole("button").first();
    await button.focus();
    // Paused before the press, so the work's 1.6 s cannot run out while the reads below are made.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 2_000);
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button).toHaveAccessibleName("Saving");
    await expect(button).toBeFocused();
    await expect(button.locator(".eulen-spinner")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await page.clock.resume();
    await expect(button).not.toHaveAttribute("aria-busy", { timeout: 4000 });
    await expect(button).toHaveAccessibleName("Save changes");
    await expect(button).toBeFocused();
  });

  test("changing content starts from the old width and settles at the new one", async ({
    page,
  }) => {
    await openPlayground(page);
    const button = specimen(page, "Content that changes in place").getByRole("button").first();
    await button.scrollIntoViewIfNeeded();
    // Press it and read the drawn width in the page, at the two moments that matter: when the outgoing
    // copy appears, and when it is removed (the change has settled: `settle()` clears the inline sizes,
    // then the copy). Reading at those moments, not by polling from the test, keeps this exact on a slow
    // runner: the specimen moves on by itself 1.6 s later ("Saved"), then back to "Save", and a poll
    // that arrived late measured "Save" against "Save" (WebKit in CI, 2026-12-04).
    const { before, atStart, settled, settledStyle } = await button.evaluate(
      (element) =>
        new Promise<{ before: number; atStart: number; settled: number; settledStyle: string }>(
          (resolve) => {
            const initial = element.getBoundingClientRect().width;
            let start: number | undefined;
            const observer = new MutationObserver(() => {
              const copy = element.querySelector(".eulen-button-morph");
              if (start === undefined) {
                if (copy) start = element.getBoundingClientRect().width;
                return;
              }
              if (copy) return;
              observer.disconnect();
              resolve({
                before: initial,
                atStart: start,
                settled: element.getBoundingClientRect().width,
                settledStyle:
                  element.querySelector(".eulen-button-content")?.getAttribute("style") ?? "",
              });
            });
            observer.observe(element, { childList: true, subtree: true });
            if (element instanceof HTMLElement) element.click();
          },
        ),
    );
    expect(Math.abs(atStart - before)).toBeLessThan(1);
    expect(Math.abs(settled - before)).toBeGreaterThan(8);
    expect(settledStyle).not.toMatch(/width/);
  });

  test("the split button's menu opens on hover and by keyboard, and its choice shows a toast", async ({
    page,
    browserName,
  }) => {
    // In WebKit on CI the playground takes about 7 s to open and the accessibility check about 10 s, so
    // the steps reached the last one at 29 s of the 30 s budget (see tabs-bar-chart.spec.ts).
    if (browserName === "webkit") test.setTimeout(test.info().timeout * 3);
    await openPlayground(page);
    const split = specimen(page, "Default action and menu");
    const arrow = split.getByRole("button", { name: "More export options" });
    // In the middle of the viewport, so reaching a row never scrolls the page: a scroll would move the
    // arrow from under the pointer, and a menu opened by hover rightly closes when the pointer leaves.
    await arrow.evaluate((element) =>
      element.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await arrow.hover();
    const menu = page.getByRole("menu");
    await expect(menu).toHaveCount(1);
    await expect(arrow).toHaveAttribute("data-popup-open", "");
    await expect(arrow.locator(".eulen-split-chevron")).toHaveCSS("rotate", "180deg");

    await menu.getByRole("menuitem", { name: "Export as Word" }).hover();
    await expect(page.locator(".eulen-menu-highlight")).toHaveAttribute("data-visible", "");
    // The split button's section and its open menu (a portal outside the section).
    expect(await wcagViolations(page, [], ["#split-button", ".eulen-menu-positioner"])).toEqual([]);
    await menu.getByRole("menuitem", { name: "Export as Word" }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator(".eulen-toast").filter({ hasText: "Exported as Word" })).toHaveCount(
      1,
    );

    await arrow.focus();
    await page.keyboard.press("ArrowDown");
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(arrow).toBeFocused();
  });

  test("a ButtonGroup announces the current choice as pressed", async ({ page }) => {
    await openPlayground(page);
    const group = page.getByRole("group", { name: "View" });
    const grid = group.getByRole("button", { name: "Grid" });
    await grid.click();
    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await expect(group.getByRole("button", { name: "List" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  test("mirror in Arabic: the menu opens from the inline end and directional icons flip", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const action = specimen(page, "الإجراء الافتراضي والقائمة").getByRole("button", {
      name: "تصدير PDF",
    });
    const arrow = specimen(page, "الإجراء الافتراضي والقائمة").getByRole("button", {
      name: "خيارات تصدير أخرى",
    });
    await arrow.scrollIntoViewIfNeeded();
    const actionBox = await action.boundingBox();
    const arrowBox = await arrow.boundingBox();
    if (!actionBox || !arrowBox) throw new Error("no split button");
    expect(arrowBox.x).toBeLessThan(actionBox.x);
    await expect(page.locator(".eulen-icon-directional").first()).toHaveCSS("scale", "-1 1");
  });

  test("sets English in Inter and Arabic in Rubik", async ({ page }) => {
    const loadedFaces = () =>
      page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts]
          .filter((face) => face.status === "loaded")
          .map((face) => face.family.replaceAll('"', ""));
      });
    await openPlayground(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /^Inter/);
    await expect.poll(loadedFaces).toContain("Inter");

    await openPlayground(page, "ar");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /^Rubik/);
    await expect.poll(loadedFaces).toContain("Rubik");
  });

  test("the whole playground passes WCAG 2.2 AA in English and Arabic", async ({ page }) => {
    // Scans the whole playground several times, in two languages: more than the default 30 s in WebKit.
    // The playground grew with the Chat's components (2026-12-06): one language's scan took 18 s alone
    // in Chromium, and over 45 s in a full parallel run, past `test.slow()`'s 90 s for two.
    test.setTimeout(180_000);
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      expect(await wcagViolations(page)).toEqual([]);
    }
  });
});
