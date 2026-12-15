/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground, switchToArabic } from "./playground";

/**
 * The Research trail in the design playground (docs/design/components/ResearchTrail.md, 20-chat.md
 * §20), in Chromium, Firefox and WebKit: a run's steps as the backend sends them, grouped by part,
 * folding once the report is written, and the report revealed in place. The appearance matrix's scans
 * (appearance.spec.ts) cover the section in every appearance.
 */

function specimen(page: Page, title: string): Locator {
  return page
    .locator("#research-trail figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

/** Takes the live specimen's next `count` steps. */
async function next(live: Locator, name: string, count: number) {
  for (let taken = 0; taken < count; taken += 1) {
    await live.getByRole("button", { name, exact: true }).click();
  }
}

/**
 * The status line's words at rest. The text morph keeps a plain copy beside the drawn words, so the
 * line's text holds them twice; its start is what it says.
 */
function said(words: string): RegExp {
  return new RegExp(`^${words.replaceAll(/[\\^$.*+?()[\]{}|]/gu, "\\$&")}`, "u");
}

test.beforeEach(async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
});

test("passes WCAG 2.2 AA in English and in Arabic, with its steps open", async ({ page }) => {
  test.slow();
  await openPlayground(page, "en", { section: "research-trail" });
  const live = specimen(page, "As it happens");
  await centerInView(live);
  await live.getByRole("button", { name: "Start" }).click();
  await next(live, "Next step", 6);
  expect(await wcagViolations(page, [], ["#research-trail"])).toEqual([]);
  await switchToArabic(page);
  expect(await wcagViolations(page, [], ["#research-trail"])).toEqual([]);
});

test("groups the work by part, says each look's end, folds once writing, and reveals the report", async ({
  page,
}) => {
  // A long walk through the playground: WebKit on CI needs more than the default 30 s.
  test.slow();
  await openPlayground(page, "en", { section: "research-trail" });
  const live = specimen(page, "As it happens");
  await centerInView(live);
  const card = live.locator(".eulen-run");
  const status = card.locator(".eulen-run-status");
  await expect(status).toHaveText(said("Waiting to start"));
  await live.getByRole("button", { name: "Start" }).click();
  await expect(status).toHaveText(said("Planning the research"));
  // The start's lap, then still.
  await expect(card.locator(".eulen-run-light")).toHaveCount(1);

  await next(live, "Next step", 1);
  await expect(status).toHaveText(said("Looking into 2 questions"));
  const steps = live.getByRole("list", { name: "Research steps" });
  await expect(steps.locator(".eulen-trail-row")).toHaveCount(2);
  await expect(steps.locator(".eulen-trail-row").first()).toContainText("Up next");

  // Two searches at once: one line each, in place; never a log.
  await next(live, "Next step", 2);
  const first = steps.locator(".eulen-trail-row").first();
  await expect(first).toContainText("Searching for “chromosome separation anaphase”");
  await expect(first.locator("bdi")).toHaveText("chromosome separation anaphase");

  // Sources read, then the look's end, said once.
  await next(live, "Next step", 3);
  await expect(first).toContainText("Spindle fibres pull the sister chromatids");
  // The part is isolated in its own direction (FSI … PDI).
  await expect(card.locator("output").last()).toHaveText(
    "Found support: ⁨What separates the chromosomes during mitosis⁩",
  );
  await first.getByRole("button", { name: "2 sources" }).click();
  await expect(first.getByText("Introduction to Cell Biology")).toBeVisible();

  // A look that found nothing solid says so in the trail's own words.
  await next(live, "Next step", 1);
  await expect(steps.locator(".eulen-trail-row").nth(1)).toContainText(
    "Nothing solid yet. It may be looked at again.",
  );
  // A later round adds a part; it comes in at the end.
  await next(live, "Next step", 1);
  await expect(status).toHaveText(said("Looking into 3 questions"));
  await expect(steps.locator(".eulen-trail-row").nth(2)).toHaveAttribute("data-entering", "");

  await next(live, "Next step", 6);
  await expect(status).toHaveText(said("Writing the report"));
  await expect(live.getByText("Looked into 3 questions, read 3 sources.")).toBeVisible();
  await expect(live.getByRole("list", { name: "Research steps" })).toHaveCount(0);

  await live.getByRole("button", { name: "Finish" }).click();
  await expect(status).toHaveText(said("Finished"));
  const answer = live.locator(".eulen-answer");
  await expect(answer).toHaveAttribute("aria-busy", "true");
  // Revealed within its 4 s at most (follow.test.tsx), then whole; the time allowed is for loaded runners.
  await expect(answer).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 });
  await expect(answer).toContainText("not on how long each phase takes");

  await live.getByRole("button", { name: "Show the research steps" }).click();
  await expect(live.getByRole("list", { name: "Research steps" })).toBeVisible();
});

test("reveals the report at once and draws no light when motion is reduced", async ({ page }) => {
  await openPlayground(page, "en", { section: "research-trail" });
  await page.getByRole("button", { name: "Reduced" }).click();
  const live = specimen(page, "As it happens");
  await centerInView(live);
  await live.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(200);
  await expect(live.locator(".eulen-run-light")).toHaveCount(0);
  await next(live, "Next step", 14);
  await live.getByRole("button", { name: "Finish" }).click();
  await expect(live.locator(".eulen-answer")).toContainText("not on how long each phase takes", {
    timeout: 1_000,
  });
});

test("cancels, keeping the steps it took", async ({ page }) => {
  await openPlayground(page, "en", { section: "research-trail" });
  const live = specimen(page, "As it happens");
  await centerInView(live);
  await live.getByRole("button", { name: "Start" }).click();
  await next(live, "Next step", 3);
  await live.getByRole("button", { name: "Cancel" }).click();
  await expect(live.locator(".eulen-run-status")).toHaveText(said("Stopped"), { timeout: 3_000 });
  await expect(live.getByText("Looked into 2 questions, no sources read.")).toBeVisible();
  await expect(live.getByRole("button", { name: "Show the research steps" })).toBeVisible();
});

test("reads right to left in Arabic, keeping an English query whole in its line", async ({
  page,
}) => {
  // A long walk through the playground: WebKit on CI needs more than the default 30 s.
  test.slow();
  await openPlayground(page, "ar", { section: "research-trail" });
  const live = specimen(page, "أثناء العمل");
  await centerInView(live);
  await live.getByRole("button", { name: "ابدأ" }).click();
  await next(live, "الخطوة التالية", 3);
  await expect(live.locator(".eulen-run-status")).toHaveText(said("البحث في سؤالين"));
  const first = live.getByRole("listitem").first();
  // No guillemets: around an isolate in a right-to-left line they render mismatched («…«).
  await expect(first.locator(".eulen-trail-line")).toHaveText(
    "البحث عن chromosome separation anaphase",
  );
  await expect(first.locator("bdi")).toHaveAttribute("dir", "auto");
  // The English query keeps its own order: its first word is drawn to the left of its last.
  const words = await first.locator("bdi").evaluate((element) => {
    const range = document.createRange();
    const text = element.firstChild;
    if (text === null) return null;
    range.setStart(text, 0);
    range.setEnd(text, 10);
    const head = range.getBoundingClientRect().x;
    range.setStart(text, (text.textContent ?? "").length - 8);
    range.setEnd(text, (text.textContent ?? "").length);
    return { head, tail: range.getBoundingClientRect().x };
  });
  expect(words && words.head < words.tail).toBe(true);
  // The icon sits at the inline start, which is the right in Arabic.
  const icon = await first.locator(".eulen-trail-icon").boundingBox();
  const text = await first.locator(".eulen-trail-text").boundingBox();
  expect(icon && text && icon.x > text.x).toBe(true);
});

test("fits a 320 px wide screen with no sideways scroll, in both languages", async ({ page }) => {
  // A long walk through the playground: WebKit on CI needs more than the default 30 s.
  test.slow();
  await page.setViewportSize({ width: 320, height: 720 });
  for (const language of ["en", "ar"] as const) {
    await openPlayground(page, language, { section: "research-trail" });
    const section = page.locator("#research-trail");
    await centerInView(section);
    const overflow = await section.evaluate((element) => {
      const width = document.documentElement.clientWidth;
      return [...element.querySelectorAll<HTMLElement>(".eulen-run *")]
        .filter((child) => {
          const found = child.getBoundingClientRect();
          return found.width > 0 && (found.right > width + 1 || found.left < -1);
        })
        .map((child) => child.className);
    });
    expect(overflow).toEqual([]);
  }
});

test.describe("with the device's reduced motion", () => {
  // The device's setting, not Eulen's: the stylesheet's media query alone must stop every entrance.
  test.use({ reducedMotion: "reduce" });

  test("brings parts and lines in without animation", async ({ page }) => {
    await openPlayground(page, "en", { section: "research-trail" });
    const live = specimen(page, "As it happens");
    await centerInView(live);
    await live.getByRole("button", { name: "Start" }).click();
    await next(live, "Next step", 8);
    // Parts the plans added while watched, and a line changed since it was drawn: marked as entering.
    const entering = live.locator(".eulen-trail-row[data-entering]").last();
    await expect(entering).toBeAttached();
    await expect(live.locator(".eulen-trail-line[data-entering]").first()).toBeAttached();
    for (const element of [entering, live.locator(".eulen-trail-line[data-entering]").first()]) {
      expect(await element.evaluate((each) => getComputedStyle(each).animationName)).toBe("none");
    }
    await expect(live.locator(".eulen-run-light")).toHaveCount(0);
  });
});

test("keeps a stored report's run's place, line for line, before it is read", async ({ page }) => {
  // A long walk through the playground: WebKit on CI needs more than the default 30 s.
  test.slow();
  for (const language of ["en", "ar"] as const) {
    await openPlayground(page, language, { section: "research-trail" });
    const folded = page
      .locator("#research-trail figure.pg-specimen")
      .nth(1)
      .locator(".eulen-trail");
    const kept = page.locator("#research-trail .eulen-run-placeholder");
    await centerInView(folded);
    const real = await folded.boundingBox();
    const busy = await kept.first().boundingBox();
    const failed = await kept.nth(1).boundingBox();
    // The same height as the folded run, busy or not.
    expect(real && busy && Math.abs(busy.height - real.height)).toBeLessThan(1);
    expect(real && failed && Math.abs(failed.height - real.height)).toBeLessThan(1);
    // A question that wraps: drawn from the report's own words, so still the same height.
    const long = page.locator("#research-trail figure.pg-specimen").nth(2);
    const longKept = await long.locator(".eulen-run-placeholder").nth(2).boundingBox();
    const longReal = await long.locator(".eulen-trail").first().boundingBox();
    const oneLine = await kept.first().locator(".eulen-run-question").boundingBox();
    const wrapped = await long
      .locator(".eulen-run-placeholder")
      .nth(2)
      .locator(".eulen-run-question")
      .boundingBox();
    expect(oneLine && wrapped && wrapped.height > oneLine.height * 1.5).toBe(true);
    expect(longKept && longReal && Math.abs(longKept.height - longReal.height)).toBeLessThan(1);
    // A run that kept no steps says so in the same place: nothing moves when it is read.
    const unkept = long.locator(".eulen-trail").nth(1);
    await expect(unkept).toContainText(
      language === "en" ? "The steps of this research weren’t kept." : "لم تُحفظ خطوات هذا البحث.",
    );
    await expect(unkept.getByRole("button")).toHaveCount(0);
    const unkeptBox = await unkept.boundingBox();
    expect(busy && unkeptBox && Math.abs(unkeptBox.height - busy.height)).toBeLessThan(1);
    await expect(kept.first()).toHaveAttribute("aria-busy", "true");
  }
});
