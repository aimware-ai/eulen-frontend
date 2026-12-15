/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground, switchToArabic } from "./playground";

/**
 * The Council trail in the design playground (docs/design/components/CouncilTrail.md,
 * PerspectiveRow.md, 20-chat.md §21), in Chromium, Firefox and WebKit: a session's steps as the backend
 * sends them, one row per view, the reviews attached, folding once the answer is written, and the
 * answer revealed in place. The appearance matrix's scans (appearance.spec.ts) cover the section in
 * every appearance.
 */

function specimen(page: Page, title: string): Locator {
  return page
    .locator("#council-trail figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

async function next(live: Locator, name: string, count: number) {
  for (let taken = 0; taken < count; taken += 1) {
    await live.getByRole("button", { name, exact: true }).click();
  }
}

/** The status line's words at rest: the text morph keeps a plain copy beside the drawn words. */
function said(words: string): RegExp {
  return new RegExp(`^${words.replaceAll(/[\\^$.*+?()[\]{}|]/gu, "\\$&")}`, "u");
}

test.beforeEach(async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
});

test("passes WCAG 2.2 AA in English and in Arabic, with its views open", async ({ page }) => {
  test.slow();
  await openPlayground(page, "en", { section: "council-trail" });
  const live = specimen(page, "As it happens");
  await centerInView(live);
  await live.getByRole("button", { name: "Start" }).click();
  await next(live, "Next step", 6);
  expect(await wcagViolations(page, [], ["#council-trail"])).toEqual([]);
  await switchToArabic(page);
  expect(await wcagViolations(page, [], ["#council-trail"])).toEqual([]);
});

test("forms each view, attaches the reviews, folds while writing, and reveals the answer", async ({
  page,
}) => {
  test.slow();
  await openPlayground(page, "en", { section: "council-trail" });
  const live = specimen(page, "As it happens");
  await centerInView(live);
  const card = live.locator(".eulen-run");
  const status = card.locator(".eulen-run-status");
  await expect(status).toHaveText(said("Waiting to start"));
  await live.getByRole("button", { name: "Start" }).click();
  await expect(status).toHaveText(said("Bringing the views together"));
  await expect(card.locator(".eulen-run-step")).toHaveText("Step 1 of 3");

  await next(live, "Next step", 1);
  await expect(status).toHaveText(said("Forming independent views"));
  const views = live.getByRole("list", { name: "Council’s views" });
  const rows = views.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("The precise view");
  await expect(rows.first()).toContainText("Taking shape");

  // A view lands: its sentence replaces "Taking shape", and it is said once.
  await next(live, "Next step", 1);
  await expect(rows.nth(2)).toContainText("Start a small project now");
  await expect(card.locator("output").last()).toHaveText("⁨The practical view⁩ is formed.");
  // A withheld sentence is said neutrally, never invented.
  await next(live, "Next step", 3);
  await expect(rows.nth(1).locator(".eulen-trail-line").first()).toHaveText("Formed.");

  await expect(status).toHaveText(said("Reviewing each other’s views"));
  await expect(card.locator(".eulen-run-step")).toHaveText("Step 2 of 3");
  await next(live, "Next step", 1);
  await expect(rows.nth(3).locator(".eulen-perspective-review")).toContainText(
    "On review The practical view underrates",
  );
  await expect(rows.first().locator(".eulen-perspective-review")).toHaveText(
    "Reviewing the other views",
  );

  await next(live, "Next step", 4);
  await expect(status).toHaveText(said("Writing the answer"));
  await expect(live.getByText("Weighed 4 views and their reviews.")).toBeVisible();
  await expect(views).toHaveCount(0);

  await live.getByRole("button", { name: "Finish" }).click();
  await expect(status).toHaveText(said("Finished"));
  const answer = live.locator(".eulen-answer").first();
  await expect(answer).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 });
  await expect(answer).toContainText("not on whether to learn it");

  // Each full view, one disclosure away once finished.
  await live.getByRole("button", { name: "Show the views" }).click();
  await live.getByRole("button", { name: /^Read the full view.*The skeptical view/u }).click();
  await expect(live.getByText("A few weeks on the basics pays back at once.")).toBeVisible();
});

test("cancels, keeping the views it formed", async ({ page }) => {
  await openPlayground(page, "en", { section: "council-trail" });
  const live = specimen(page, "As it happens");
  await centerInView(live);
  await live.getByRole("button", { name: "Start" }).click();
  await next(live, "Next step", 3);
  await live.getByRole("button", { name: "Cancel" }).click();
  await expect(live.locator(".eulen-run-status")).toHaveText(said("Stopped"), { timeout: 10_000 });
  await expect(live.getByText("Weighed 2 views.")).toBeVisible();
  await live.getByRole("button", { name: "Show the views" }).click();
  await expect(live.getByRole("listitem").nth(1)).toContainText("Didn’t take shape.");
});

test("reads right to left in Arabic, with Arabic-Indic digits and the icon at the inline start", async ({
  page,
}) => {
  test.slow();
  await openPlayground(page, "ar", { section: "council-trail" });
  const live = specimen(page, "أثناء العمل");
  await centerInView(live);
  await live.getByRole("button", { name: "ابدأ" }).click();
  await next(live, "الخطوة التالية", 2);
  await expect(live.locator(".eulen-run-status")).toHaveText(said("تكوين آراء مستقلة"));
  await expect(live.locator(".eulen-run-step")).toHaveText("الخطوة ١ من ٣");
  const first = live.getByRole("listitem").first();
  await expect(first).toContainText("الرأي الدقيق");
  const icon = await first.locator(".eulen-trail-icon").boundingBox();
  const text = await first.locator(".eulen-trail-text").boundingBox();
  expect(icon && text && icon.x > text.x).toBe(true);
  // No letter-spacing on Arabic text (CLAUDE.md §5).
  const spacing = await first
    .locator(".eulen-trail-question")
    .evaluate((element) => getComputedStyle(element).letterSpacing);
  expect(["normal", "0px"]).toContain(spacing);
});

test("fits a 320 px wide screen with no sideways scroll, in both languages", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 720 });
  for (const language of ["en", "ar"] as const) {
    await openPlayground(page, language, { section: "council-trail" });
    const section = page.locator("#council-trail");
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
  test.use({ reducedMotion: "reduce" });

  test("brings views and reviews in without animation, and draws no light", async ({ page }) => {
    await openPlayground(page, "en", { section: "council-trail" });
    const live = specimen(page, "As it happens");
    await centerInView(live);
    await live.getByRole("button", { name: "Start" }).click();
    await next(live, "Next step", 6);
    const entering = live.locator(".eulen-trail-line[data-entering]");
    await expect(entering.first()).toBeAttached();
    for (const element of await entering.all()) {
      expect(await element.evaluate((each) => getComputedStyle(each).animationName)).toBe("none");
    }
    await expect(live.locator(".eulen-run-light")).toHaveCount(0);
  });
});

test("keeps a stored answer's session's place, line for line, before it is read", async ({
  page,
}) => {
  test.slow();
  for (const language of ["en", "ar"] as const) {
    await openPlayground(page, language, { section: "council-trail" });
    const loading = page.locator("#council-trail figure.pg-specimen").nth(2);
    await centerInView(loading);
    const kept = loading.locator(".eulen-run-placeholder");
    const busy = await kept.first().boundingBox();
    const failed = await kept.nth(1).boundingBox();
    const real = await loading.locator(".eulen-trail").first().boundingBox();
    expect(real && busy && Math.abs(busy.height - real.height)).toBeLessThan(1);
    expect(real && failed && Math.abs(failed.height - real.height)).toBeLessThan(1);
    const unkept = loading.locator(".eulen-trail").nth(1);
    await expect(unkept).toContainText(
      language === "en" ? "The steps of this Council weren’t kept." : "لم تُحفظ خطوات هذا المجلس.",
    );
    await expect(unkept.getByRole("button")).toHaveCount(0);
    const unkeptBox = await unkept.boundingBox();
    expect(busy && unkeptBox && Math.abs(unkeptBox.height - busy.height)).toBeLessThan(1);
    await expect(kept.first()).toHaveAttribute("aria-busy", "true");
  }
});
