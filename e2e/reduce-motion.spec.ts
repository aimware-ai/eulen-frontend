/// <reference lib="dom" />
import { type BrowserContext, expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground, playgroundShown } from "./playground";

/**
 * Eulen's own "Reduce motion" setting (docs/design/09-motion.md §5, D10), in Chromium, Firefox and
 * WebKit: every reduced form applies under the setting alone and under the device's setting alone; the
 * setting cannot undo the device's; it takes effect at once, settling what is already moving; and it
 * persists and follows other tabs.
 */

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

function reduceMotionSwitch(page: Page): Locator {
  return specimen(page, "switch", "A preference").getByRole("switch", { name: "Reduce motion" });
}

/** The spinner's turn, read from a spinner placed on the page: a CSS-only reduced form. */
function spinnerAnimation(page: Page): Promise<string> {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    probe.className = "eulen-spinner";
    document.body.append(probe);
    const name = getComputedStyle(probe).animationName;
    probe.remove();
    return name;
  });
}

/** A press on the primary button: scaled to 97% with full motion, still when reduced. */
async function pressedScale(page: Page): Promise<string> {
  const primary = specimen(page, "button", "Variants").getByRole("button", { name: "Primary" });
  await centerInView(primary);
  await primary.hover();
  await page.mouse.down();
  // The press settles over 150 ms; reading after that shows where it rests.
  await page.waitForTimeout(250);
  const scale = await primary.evaluate((element) => getComputedStyle(element).scale);
  await page.mouse.up();
  return scale;
}

/** How the switch's thumb travels: a reduced switch moves at once. */
async function thumbDurations(page: Page): Promise<string[]> {
  const control = specimen(page, "switch", "With a label and a description").getByRole("switch");
  return control.locator(".eulen-switch-thumb").evaluate((thumb) =>
    getComputedStyle(thumb)
      .transitionDuration.split(",")
      .map((value) => value.trim()),
  );
}

/** How a modal arrives: an opacity fade of 150 ms when reduced. */
async function modalTransition(page: Page) {
  const sizes = specimen(page, "modal", "Sizes");
  await centerInView(sizes);
  await sizes.getByRole("button", { name: "Medium" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCount(1);
  const transition = await dialog.evaluate((element) => {
    const style = getComputedStyle(element);
    return { property: style.transitionProperty, duration: style.transitionDuration };
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  return transition;
}

async function expectReducedForms(page: Page) {
  expect(await spinnerAnimation(page)).toBe("none");
  expect(await pressedScale(page)).toBe("none");
  expect((await thumbDurations(page)).every((value) => value === "0s")).toBe(true);
  expect(await modalTransition(page)).toEqual({ property: "opacity", duration: "0.15s" });
}

test.describe("reduce motion", () => {
  test("is off by default, and full motion plays when the device does not ask for less", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPlayground(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-reduce-motion");
    await expect(reduceMotionSwitch(page)).not.toBeChecked();
    expect(await spinnerAnimation(page)).not.toBe("none");
    expect(await pressedScale(page)).toBe("0.97");
    expect((await thumbDurations(page)).some((value) => value !== "0s")).toBe(true);
  });

  test("lands gliding table rows at once when turned on mid-glide", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPlayground(page);
    const example = specimen(page, "data-table", "Filters and selection");
    await centerInView(example);
    const reduce = page.getByRole("button", { name: "Reduced", exact: true });
    const handle = await reduce.elementHandle();
    // Sorted, then reduced two frames into the glide, all inside the page so the glide is still running.
    const states = await example
      .getByRole("button", { name: "Pages" })
      .evaluate(async (button: HTMLElement, reduceButton) => {
        const rows = () => [
          ...(button.closest("figure")?.querySelectorAll<HTMLElement>("tbody tr") ?? []),
        ];
        const moving = () => rows().some((row) => getComputedStyle(row).transform !== "none");
        button.click();
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const before = moving();
        if (!(reduceButton instanceof HTMLElement)) throw new Error("no Reduced button");
        reduceButton.click();
        await new Promise(requestAnimationFrame);
        return { before, after: moving() };
      }, handle);
    expect(states).toEqual({ before: true, after: false });
  });

  test("applies every reduced form under the setting alone", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPlayground(page);
    const control = reduceMotionSwitch(page);
    await centerInView(control);
    await control.focus();
    await page.keyboard.press("Space");
    await expect(control).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "");
    // The settings bar shows the same setting.
    await expect(page.getByRole("button", { name: "Reduced", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expectReducedForms(page);
  });

  test("applies every reduced form under the device's setting alone, and cannot undo it", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlayground(page);
    await page.getByRole("button", { name: "Follow device", exact: true }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-reduce-motion");
    await expect(reduceMotionSwitch(page)).not.toBeChecked();
    await expectReducedForms(page);
  });

  test("settles what is already moving the moment it is turned on", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPlayground(page);
    // A long transition and a long animation, both mid-flight.
    await page.evaluate(() => {
      const fading = document.createElement("div");
      fading.id = "probe-transition";
      fading.style.opacity = "0";
      fading.style.transition = "opacity 20s linear";
      document.body.append(fading);
      void fading.offsetWidth;
      fading.style.opacity = "1";
      const moving = document.createElement("div");
      moving.id = "probe-animation";
      document.body.append(moving);
      moving.animate([{ translate: "0px" }, { translate: "100px" }], {
        duration: 20_000,
        fill: "forwards",
      });
    });
    const running = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => {
            const effect = animation.effect;
            return (
              effect instanceof KeyframeEffect &&
              effect.target instanceof Element &&
              effect.target.id.startsWith("probe-")
            );
          })
          .map((animation) => animation.playState),
      );
    await expect.poll(running).toEqual(["running", "running"]);

    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    await expect.poll(running).toEqual(["finished"]);
    const settled = await page.evaluate(() => {
      const fading = document.getElementById("probe-transition");
      const moving = document.getElementById("probe-animation");
      if (!fading || !moving) throw new Error("probes missing");
      return {
        opacity: getComputedStyle(fading).opacity,
        translate: getComputedStyle(moving).translate,
      };
    });
    expect(settled).toEqual({ opacity: "1", translate: "100px" });
  });

  test("persists on this device and follows other tabs", async ({ context, page }) => {
    // The whole playground loads three times (two tabs and a reload): past the default 30 s in
    // WebKit on CI's runners once the Chat's components joined it (2026-12-06).
    test.slow();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPlayground(page);
    const other = await openSecondTab(context);

    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    await expect(other.locator("html")).toHaveAttribute("data-reduce-motion", "");
    await expect(reduceMotionSwitch(other)).toBeChecked();

    await page.reload();
    await playgroundShown(page);
    await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "");

    await other.getByRole("button", { name: "Follow device", exact: true }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-reduce-motion");
  });
});

async function openSecondTab(context: BrowserContext): Promise<Page> {
  const other = await context.newPage();
  await other.emulateMedia({ reducedMotion: "no-preference" });
  await openPlayground(other);
  return other;
}
