/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground } from "./playground";
import { settle } from "./settle";

/**
 * Sources, Answer feedback and Follow-up questions in the design playground
 * (docs/design/components/SourcePicker.md, AnswerFeedback.md, FollowUps.md), in Chromium, Firefox and
 * WebKit. The whole playground's WCAG 2.2 AA scans, in every appearance and both languages, cover their
 * sections at rest too (appearance.spec.ts).
 */

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts). Firefox is slow
// to scan an open panel: its WCAG scans here ran past 30 s with the three browsers running at once.
test.beforeEach(({ browserName }) => {
  if (browserName !== "chromium") test.setTimeout(test.info().timeout * 3);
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

/** The box a pointer can hit: the element's own, grown by any `::after` hit area it draws. */
async function hitHeight(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const own = element.getBoundingClientRect().height;
    const after = getComputedStyle(element, "::after");
    if (after.content === "none" || after.position !== "absolute") return own;
    const top = Number.parseFloat(after.top) || 0;
    const bottom = Number.parseFloat(after.bottom) || 0;
    return own - top - bottom;
  });
}

// ---------- Sources ----------

test.describe("sources", () => {
  test("chooses several of one kind, names them on the control, and warns before replacing them", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "en", { section: "source-picker", timeout: 15_000 });
    const choosing = specimen(page, "source-picker", "Choosing sources");
    await centerInView(choosing);
    await choosing.getByRole("button", { name: "Sources", exact: true }).click();

    const panel = page.getByRole("dialog", { name: "Answer only from" });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("tab", { name: "Chat files" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await panel.getByRole("checkbox", { name: "Lab notes week 3.docx" }).click();
    await panel.getByRole("checkbox", { name: "Lecture 7 – Enzymes.pdf" }).click();
    await expect(choosing.getByRole("button", { name: "Sources 2" })).toHaveAccessibleDescription(
      "2 sources chosen",
    );

    await panel.getByRole("tab", { name: "Library" }).click();
    await expect(
      panel.getByText("Choosing here replaces what you chose in Chat files."),
    ).toBeVisible();
    await panel.getByRole("searchbox", { name: "Search your Library" }).fill("kinetics");
    await expect(panel.getByRole("checkbox")).toHaveCount(1);

    await settle(panel);
    expect(
      await wcagViolations(page, ["target-size"], ["#source-picker", ".eulen-popover"]),
    ).toEqual([]);

    await panel.getByRole("button", { name: "Done" }).click();
    await expect(panel).toBeHidden();
    await expect(choosing.getByRole("button", { name: "Sources 2" })).toBeFocused();
  });

  test("says when the Library can’t be searched, with a way to try again", async ({ page }) => {
    await openPlayground(page, "en", { section: "source-picker", timeout: 15_000 });
    const failed = specimen(page, "source-picker", "When the Library can’t be searched");
    await centerInView(failed);
    await failed.getByRole("button", { name: "Sources", exact: true }).click();
    const panel = page.getByRole("dialog", { name: "Answer only from" });
    await expect(panel.getByRole("alert")).toHaveText(/Couldn’t search your Library\./);
    await panel.getByRole("button", { name: "Try again" }).click();
    await expect(panel.getByText("Searching your Library")).toBeVisible();
  });

  test("speaks Arabic and lays the panel out from the right", async ({ page }) => {
    await openPlayground(page, "ar", { section: "source-picker", timeout: 15_000 });
    const choosing = specimen(page, "source-picker", "اختيار المصادر");
    await centerInView(choosing);
    await choosing.getByRole("button", { name: "المصادر", exact: true }).click();
    const panel = page.getByRole("dialog", { name: "الإجابة فقط من" });
    await expect(panel).toHaveAttribute("dir", "rtl");
    const tabs = panel.getByRole("tab");
    await expect(tabs).toHaveText(["ملفات المحادثة", "المكتبة", "الكتابة", "المقررات", "دراستي"]);
    // The first tab starts the row at the right.
    const first = await tabs.nth(0).boundingBox();
    const second = await tabs.nth(1).boundingBox();
    expect(first !== null && second !== null && first.x > second.x).toBe(true);
    await settle(panel);
    expect(
      await wcagViolations(page, ["target-size"], ["#source-picker", ".eulen-popover"]),
    ).toEqual([]);
  });
});

// ---------- Answer feedback ----------

test.describe("answer feedback", () => {
  test("rates at once, opens the form for Not helpful, and sends what went wrong", async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "en", { section: "answer-feedback", timeout: 15_000 });
    const rating = specimen(page, "answer-feedback", "Rating an answer");
    await centerInView(rating);
    const helpful = rating.getByRole("button", { name: "Helpful", exact: true });
    const notHelpful = rating.getByRole("button", { name: "Not helpful", exact: true });

    for (const toggle of [helpful, notHelpful]) {
      expect(await hitHeight(toggle)).toBeGreaterThanOrEqual(44);
    }

    await helpful.click();
    await expect(helpful).toHaveAttribute("aria-pressed", "true");
    await notHelpful.click();
    await expect(helpful).toHaveAttribute("aria-pressed", "false");
    await expect(notHelpful).toHaveAttribute("aria-pressed", "true");

    const reasons = rating.getByRole("group", { name: "What went wrong?" });
    await expect(reasons).toBeVisible();
    await expect(reasons.getByRole("button", { name: "Incorrect" })).toBeFocused();
    // The form takes the actions' whole width, below them.
    const form = await rating.locator(".eulen-answer-feedback-form").boundingBox();
    const toggles = await rating.locator(".eulen-answer-feedback-toggles").boundingBox();
    expect(form !== null && toggles !== null && form.y > toggles.y + toggles.height - 1).toBe(true);

    await settle(rating);
    expect(await wcagViolations(page, [], ["#answer-feedback"])).toEqual([]);

    await reasons.getByRole("button", { name: "Too long" }).click();
    await rating.getByLabel("Anything else? (optional)").fill("Skip the definition.");
    await rating.getByRole("button", { name: "Send", exact: true }).click();
    await expect(reasons).toBeHidden();
    await expect(notHelpful).toBeFocused();
    await expect(rating.locator(".eulen-answer-feedback output")).toHaveText(
      "Thanks for telling us.",
    );
  });

  test("keeps the form and what was written when sending fails", async ({ page }) => {
    await openPlayground(page, "en", { section: "answer-feedback", timeout: 15_000 });
    const failing = specimen(page, "answer-feedback", "When sending fails");
    await centerInView(failing);
    await failing.getByRole("button", { name: "Not helpful", exact: true }).click();
    await failing.getByLabel("Anything else? (optional)").fill("Wrong year.");
    await failing.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.locator(".eulen-toast")).toContainText(
      "Couldn’t send that. What you wrote is still there.",
    );
    await expect(failing.getByLabel("Anything else? (optional)")).toHaveValue("Wrong year.");
  });

  test("speaks Arabic", async ({ page }) => {
    await openPlayground(page, "ar", { section: "answer-feedback", timeout: 15_000 });
    const rating = specimen(page, "answer-feedback", "تقييم إجابة");
    await centerInView(rating);
    await rating.getByRole("button", { name: "غير مفيدة", exact: true }).click();
    await expect(rating.getByRole("group", { name: "ما المشكلة في الإجابة؟" })).toBeVisible();
    await settle(rating);
    expect(await wcagViolations(page, [], ["#answer-feedback"])).toEqual([]);
  });
});

// ---------- Follow-up questions ----------

test.describe("follow-up questions", () => {
  test("lists the questions as full-width rows of 44 px or more, and sends the one pressed", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "follow-ups", timeout: 15_000 });
    const under = specimen(page, "follow-ups", "Under an answer");
    await centerInView(under);
    const group = under.getByRole("group", { name: "Ask next" });
    const rows = group.getByRole("button");
    await expect(rows).toHaveCount(3);
    for (const row of await rows.all()) {
      expect(await hitHeight(row)).toBeGreaterThanOrEqual(44);
    }
    await rows.nth(1).click();
    await expect(page.locator(".eulen-toast")).toContainText(
      "Sent: Is penicillin a competitive inhibitor?",
    );

    const offline = specimen(page, "follow-ups", "Offline");
    await expect(
      offline.getByRole("group", { name: "Ask next" }).getByRole("button").first(),
    ).toBeDisabled();
    await settle(under);
    expect(await wcagViolations(page, [], ["#follow-ups"])).toEqual([]);
  });

  test("speaks Arabic, each question reading from the right", async ({ page }) => {
    await openPlayground(page, "ar", { section: "follow-ups", timeout: 15_000 });
    const under = specimen(page, "follow-ups", "تحت إجابة");
    await centerInView(under);
    const row = under.getByRole("group", { name: "أسئلة للمتابعة" }).getByRole("button").first();
    const text = row.locator(".eulen-follow-up-text");
    const arrow = row.locator(".eulen-follow-up-icon");
    const words = await text.boundingBox();
    const icon = await arrow.boundingBox();
    // The arrow ends the row: at its left in Arabic.
    expect(words !== null && icon !== null && icon.x < words.x).toBe(true);
    await settle(under);
    expect(await wcagViolations(page, [], ["#follow-ups"])).toEqual([]);
  });
});
