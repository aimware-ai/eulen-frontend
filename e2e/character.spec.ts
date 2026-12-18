/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { wcagViolations } from "./axe";
import { openPlayground } from "./playground";
import { CHARACTER_STATES } from "../src/components/eulen-character/states";

/**
 * Eulen's character (docs/design/17-character.md) in the design playground, in Chromium, Firefox and
 * WebKit: decorative everywhere it is drawn; its eyes follow the pointer, and only where its state
 * allows; its own motion settles still and then writes nothing; under reduced motion it
 * holds each state's still pose and ignores the pointer; and its section passes axe in both languages.
 */

function stage(page: Page): Locator {
  return page.locator("#character .pg-character-stage svg");
}

function cells(page: Page): Locator {
  return page.locator("#character .pg-character-cell svg");
}

/** The first pupil's transform: where the eyes look. */
function pupil(character: Locator): Promise<string | null> {
  return character.locator(".eulen-character-pupil").first().getAttribute("transform");
}

/**
 * Brings a character to the middle of the viewport and waits until it rests there: the playground
 * scrolls itself to the address's section after it loads, so a box read before that has settled is
 * somewhere else.
 */
async function centerInView(locator: Locator) {
  await expect
    .poll(
      async () => {
        await locator.evaluate((element) =>
          element.scrollIntoView({ block: "center", behavior: "instant" }),
        );
        const before = await locator.boundingBox();
        await locator.page().waitForTimeout(150);
        const after = await locator.boundingBox();
        const viewport = locator.page().viewportSize();
        return (
          before !== null &&
          after !== null &&
          viewport !== null &&
          before.y === after.y &&
          after.y >= 0 &&
          after.y + after.height <= viewport.height
        );
      },
      { timeout: 20_000 },
    )
    .toBe(true);
}

/** The horizontal place in a transform's first translate. */
function x(transform: string | null): number {
  return Number(/translate\(([-\d.]+)/.exec(transform ?? "")?.[1]);
}

/** Attribute writes inside an element over `ms`. */
function writesOver(character: Locator, ms: number): Promise<number> {
  return character.evaluate(
    (element, wait) =>
      new Promise<number>((resolve) => {
        let writes = 0;
        const observer = new MutationObserver((records) => {
          writes += records.length;
        });
        observer.observe(element, { attributes: true, subtree: true });
        setTimeout(() => {
          observer.disconnect();
          resolve(writes);
        }, wait);
      }),
    ms,
  );
}

test.describe("the character", () => {
  // Each test loads the whole playground and waits on real time (a settle, a glance): under a full
  // parallel run, Firefox and WebKit took 40 s over it, past the default 30 s.
  test.beforeEach(() => {
    test.slow();
  });

  test("is decorative in every state, and named by the words beside it", async ({ page }) => {
    await openPlayground(page, "en", { section: "character" });
    await expect(cells(page)).toHaveCount(CHARACTER_STATES.length);
    for (const character of await cells(page).all()) {
      await expect(character).toHaveAttribute("aria-hidden", "true");
    }
    expect(await page.locator("#character [role='img']").count()).toBe(0);
  });

  test("follows the pointer with its eyes, and not while it thinks", async ({ page }) => {
    await openPlayground(page, "en", { section: "character" });
    const character = stage(page);
    await centerInView(character);
    const box = (await character.boundingBox())!;
    const y = box.y + box.height * 0.4;
    await page.mouse.move(box.x - 300, y, { steps: 6 });
    await expect.poll(() => pupil(character)).not.toBeNull();
    await page.waitForTimeout(900);
    const left = await pupil(character);
    await page.mouse.move(box.x + box.width + 300, y, { steps: 6 });
    await page.waitForTimeout(900);
    const right = await pupil(character);
    expect(x(right)).toBeGreaterThan(x(left));

    await page.getByRole("button", { name: "Thinking", exact: true }).click();
    await page.waitForTimeout(1_200);
    await page.mouse.move(box.x - 300, y + 200, { steps: 6 });
    await page.waitForTimeout(300);
    const thinkingA = x(await pupil(character));
    await page.mouse.move(box.x + box.width + 300, y - 200, { steps: 6 });
    await page.waitForTimeout(300);
    const thinkingB = x(await pupil(character));
    // Its own drift moves the look a little; the pointer, which swept across it, does not move it at all.
    expect(Math.abs(thinkingB - thinkingA)).toBeLessThan(Math.abs(x(right) - x(left)));
  });

  test("settles still, then writes nothing", async ({ page }) => {
    await openPlayground(page, "en", { section: "character" });
    const character = cells(page).first();
    await centerInView(character);
    // Its motion ends inside 5 s of the state arriving, which is when it first came into view (the
    // arithmetic is motion.test.ts's); a browser's frames under load are not a clock, so this waits for
    // the stillness with room, then holds it to it.
    await expect.poll(() => writesOver(character, 500), { timeout: 10_000 }).toBe(0);
    expect(await writesOver(character, 1_500)).toBe(0);
  });

  test("holds each state's still pose under reduced motion, whatever the pointer does", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlayground(page, "en", { section: "character" });
    const character = stage(page);
    await centerInView(character);
    const box = (await character.boundingBox())!;
    const before = await pupil(character);
    const writes = writesOver(character, 1_200);
    await page.mouse.move(box.x - 300, box.y, { steps: 6 });
    await page.mouse.move(box.x + box.width + 300, box.y + box.height, { steps: 6 });
    expect(await writes).toBe(0);
    expect(await pupil(character)).toBe(before);
    // A new state is its pose at once.
    await page.getByRole("button", { name: "Sleeping", exact: true }).click();
    await expect(character).toHaveAttribute("data-state", "sleeping");
    await expect(
      character.locator(".eulen-character-closed:not(.eulen-character-content)").first(),
    ).toHaveCSS("opacity", "1");
  });

  test("bounces thinking's dots only while nothing asks for less motion", async ({ page }) => {
    await openPlayground(page, "en", { section: "character" });
    const character = stage(page);
    await centerInView(character);
    await page.getByRole("button", { name: "Thinking", exact: true }).click();
    await expect(character).toHaveAttribute("data-state", "thinking");
    const bouncing = () =>
      character
        .locator(".eulen-character-dot")
        .evaluateAll(
          (dots) =>
            dots
              .flatMap((dot) => dot.getAnimations())
              .filter((animation) => animation.playState === "running").length,
        );
    // With motion, the dots bounce: the check below would see it.
    await expect.poll(bouncing).toBeGreaterThan(0);
    // The device asks for less motion, Eulen's own setting untouched: they hold still at once
    // (17-character.md §10).
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(bouncing).toBe(0);
  });

  for (const language of ["en", "ar"] as const) {
    test(`passes axe in its section (${language})`, async ({ page }) => {
      await openPlayground(page, language, { section: "character" });
      expect(await wcagViolations(page, [], ["#character"])).toEqual([]);
    });
  }

  test("is still on a run's card until the work moves, then takes the work's state", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "research-trail" });
    const specimen = page.locator("#research-trail figure.pg-specimen").first();
    const character = specimen.locator(".eulen-run .eulen-character");
    await centerInView(character);
    await expect(character).toHaveAttribute("data-state", "idle");
    // Waiting to start, nothing has happened: it holds still.
    expect(await writesOver(character, 1_000)).toBe(0);
    await specimen.getByRole("button", { name: "Start", exact: true }).click();
    await expect(character).toHaveAttribute("data-state", "thinking");
    await specimen.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(character).toHaveAttribute("data-state", "working");
    // Its motion is the step's, and settles.
    await expect.poll(() => writesOver(character, 500), { timeout: 10_000 }).toBe(0);
  });

  test("hears Council's views out as they form", async ({ page }) => {
    await openPlayground(page, "en", { section: "council-trail" });
    const specimen = page.locator("#council-trail figure.pg-specimen").first();
    const character = specimen.locator(".eulen-run .eulen-character");
    await centerInView(character);
    await specimen.getByRole("button", { name: "Start", exact: true }).click();
    await specimen.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(character).toHaveAttribute("data-state", "listening");
    await expect(character).toHaveAttribute("aria-hidden", "true");
  });
});
