/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { settle } from "./settle";
import { expectRem, rem } from "./scale";

/**
 * The form controls in the design playground (docs/design/components/Input.md, Textarea.md,
 * Checkbox.md, Radio.md), in Chromium, Firefox and WebKit. Their WCAG 2.2 AA scans run with the whole
 * playground, in every appearance and both languages (buttons.spec.ts, appearance.spec.ts).
 */

type Section = "input" | "textarea" | "checkbox" | "radio";

/** The first specimen with this title within a section. */
function specimen(page: Page, section: Section, title: string): Locator {
  return page
    .locator(`#${section} figure.pg-specimen`)
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();
}

/** The toast that says this (its words are also in its announcement, so match the toast itself). */
function toast(page: Page, text: string): Locator {
  return page.locator(".eulen-toast").filter({ hasText: text });
}

async function centerInView(locator: Locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

/** Whether the point lies on the element or inside it. */
async function hits(page: Page, element: Locator, x: number, y: number): Promise<boolean> {
  const handle = await element.elementHandle();
  return page.evaluate(
    ([target, pointX, pointY]) => {
      const found = document.elementFromPoint(pointX, pointY);
      return found !== null && target instanceof Element && target.contains(found);
    },
    [handle, x, y] as const,
  );
}

test.describe("input", () => {
  test("draws at 2, 2.25 and 3 rem, and its 44 px target focuses the text", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "input", "Sizes");
    await centerInView(sizes);
    const shells = sizes.locator(".eulen-text-field");
    const heights = await shells.evaluateAll((all) =>
      all.map((shell) => shell.getBoundingClientRect().height),
    );
    expect(heights).toHaveLength(3);
    [2, 2.25, 3].forEach((size, index) => expect(heights[index]).toBeCloseTo(rem(size), 0));
    await expectRem(shells.first(), "border-radius", 999);

    // 21 px above the small field's center is still the field, though it is drawn 2 rem tall.
    const small = shells.first();
    const box = await small.boundingBox();
    if (!box) throw new Error("no small field");
    const x = box.x + 40;
    const y = box.y + box.height / 2 - 21;
    expect(await hits(page, small, x, y)).toBe(true);
    await page.mouse.click(x, y);
    await expect(small.getByRole("searchbox")).toBeFocused();
  });

  test("takes a press on its text itself, as the Textarea does, so the caret lands there", async ({
    page,
  }) => {
    await openPlayground(page);
    for (const control of [
      specimen(page, "input", "Hint and character count").getByRole("textbox").first(),
      specimen(page, "textarea", "Character count").getByRole("textbox").first(),
    ]) {
      await centerInView(control);
      const box = await control.boundingBox();
      if (!box) throw new Error("no control");
      const reached = await control.evaluate(
        (element, [x, y]) => document.elementFromPoint(x, y) === element,
        [box.x + box.width / 2, box.y + box.height / 2] as const,
      );
      expect(reached).toBe(true);
    }
  });

  test("says what is missing on submit, never while typing, and clears the error on a fix", async ({
    page,
  }) => {
    await openPlayground(page);
    const form = specimen(page, "input", "In a form");
    await centerInView(form);
    const email = form.getByRole("textbox", { name: "Email" });
    await email.fill("name@");
    await expect(email).not.toHaveAttribute("aria-invalid");

    await form.getByRole("button", { name: "Save email" }).click();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAccessibleDescription(
      "Enter an email address like name@example.com.",
    );
    await expect(email).toBeFocused();

    await email.fill("name@example.com");
    await expect(email).not.toHaveAttribute("aria-invalid");
    await form.getByRole("button", { name: "Save email" }).click();
    await expect(toast(page, "Reminders will go to name@example.com")).toHaveCount(1);
  });

  test("counts toward its limit and announces reaching it, in Arabic-Indic digits in Arabic", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const field = specimen(page, "input", "تلميح وعدد الأحرف").getByRole("textbox", {
      name: "اسم مجموعة البطاقات",
    });
    await centerInView(field);
    await field.fill("خلية");
    await expect(field).toHaveAccessibleDescription("٤ أحرف");

    const title = specimen(page, "input", "تلميح وعدد الأحرف").getByRole("textbox", {
      name: "عنوان الملاحظة",
    });
    await title.fill("أ".repeat(40));
    await expect(specimen(page, "input", "تلميح وعدد الأحرف").locator("output")).toHaveText(
      "بلغ النص الحد الأقصى: ٤٠ حرفًا.",
    );
  });

  test("keeps fixed text before an address in Arabic, in the address's own direction", async ({
    page,
  }) => {
    await openPlayground(page, "ar");
    const link = specimen(page, "input", "أيقونات ونصوص ثابتة").getByRole("textbox", {
      name: "رابط المصدر",
    });
    await centerInView(link);
    const prefix = link.locator(
      "xpath=preceding-sibling::*[contains(@class,'eulen-text-field-affix')]",
    );
    const [prefixBox, linkBox] = await Promise.all([prefix.boundingBox(), link.boundingBox()]);
    if (!prefixBox || !linkBox) throw new Error("no link field");
    expect(prefixBox.x).toBeLessThan(linkBox.x);
  });
});

test.describe("textarea", () => {
  test("grows a line at a time to eight lines, then scrolls, and shrinks again", async ({
    page,
  }) => {
    await openPlayground(page);
    const question = specimen(page, "textarea", "Grows with your words").getByRole("textbox", {
      name: "Question",
    });
    await centerInView(question);
    const height = () => question.evaluate((element) => element.getBoundingClientRect().height);
    const oneLine = await height();
    // At one line it is the Input's height (2.25 rem), less its 0.25 rem inset and 1 px border on each
    // side.
    expect(oneLine).toBeCloseTo(rem(2.25) - 2 * rem(0.25) - 2, 0);

    await question.fill("one\ntwo");
    const twoLines = await height();
    expect(twoLines).toBeGreaterThan(oneLine);

    await question.fill(Array.from({ length: 12 }, (_, line) => `line ${line}`).join("\n"));
    const most = await height();
    // A line is the field's 1.25 rem leading, laid out to the pixel grid: taken from the stylesheet,
    // not from one measured step, which would carry its rounding into every line after it.
    const lineHeight = rem(1.25);
    expect(twoLines - oneLine).toBeCloseTo(lineHeight, 0);
    expect(most).toBeCloseTo(oneLine + 7 * lineHeight, 0);
    await expect(question).toHaveCSS("overflow-y", "auto");

    await question.fill("");
    expect(await height()).toBe(oneLine);
    await expect(question).toHaveCSS("overflow-y", "hidden");
  });

  test("submits under its name, says when it is too short, and clears with its form", async ({
    page,
  }) => {
    await openPlayground(page);
    const form = specimen(page, "textarea", "In a form");
    await centerInView(form);
    const suggestion = form.getByRole("textbox", { name: "What would make this guide clearer?" });
    await suggestion.fill("Add a diagram");
    await form.getByRole("button", { name: "Send" }).click();
    await expect(suggestion).toHaveAttribute("aria-invalid", "true");

    await form.getByRole("button", { name: "Clear" }).click();
    await expect(suggestion).toHaveValue("");
    await expect(suggestion).not.toHaveAttribute("aria-invalid");
    await expect(form.getByText("0/500")).toHaveCount(1);
  });
});

test.describe("checkbox", () => {
  test("fills first, then draws its check; reduced motion shows the change at once", async ({
    page,
  }) => {
    await openPlayground(page);
    const box = specimen(page, "checkbox", "States").getByRole("checkbox", {
      name: "Include page numbers",
    });
    const check = box.first().locator(".eulen-checkbox-check");
    // The check waits for the fill: its stroke starts once the 120 ms fill is done.
    await expect(check).toHaveCSS("transition-delay", /0\.12s/);

    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    await expect(check).toHaveCSS("transition-delay", "0s, 0s");
    const unchecked = box.first();
    await centerInView(unchecked);
    await unchecked.click();
    await expect(unchecked).toHaveAttribute("aria-checked", "true");
    await expect(check).toHaveCSS("stroke-dashoffset", "0px");
  });

  test("answers to a press anywhere on its 44 px row, and ticks every chapter from one box", async ({
    page,
  }) => {
    await openPlayground(page);
    const picker = specimen(page, "checkbox", "Select all");
    await centerInView(picker);
    const all = picker.getByRole("checkbox", { name: "All chapters" });
    await expect(all).toHaveAttribute("aria-checked", "mixed");

    const row = picker.locator("label.eulen-choice").first();
    const rowBox = await row.boundingBox();
    if (!rowBox) throw new Error("no row");
    expect(rowBox.height).toBeGreaterThanOrEqual(44);
    await picker.getByText("All chapters", { exact: true }).click();
    await expect(all).toHaveAttribute("aria-checked", "true");
    for (const chapter of ["Cells", "Genetics", "Evolution"]) {
      await expect(picker.getByRole("checkbox", { name: chapter })).toHaveAttribute(
        "aria-checked",
        "true",
      );
    }
  });

  test("a box without a visible label answers to 44 × 44 px", async ({ page }) => {
    await openPlayground(page);
    const box = specimen(page, "checkbox", "States").locator(".eulen-choice-box[data-standalone]");
    await centerInView(box);
    const rect = await box.boundingBox();
    if (!rect) throw new Error("no unlabelled box");
    expect(rect.height).toBeCloseTo(rem(1), 0);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    // 21.5 px from the center is inside a 44 px area and outside a 42 px one.
    for (const [x, y] of [
      [cx, cy - 21.5],
      [cx, cy + 21.5],
      [cx - 21.5, cy],
      [cx + 21.5, cy],
    ] as const) {
      expect(await hits(page, box, x, y)).toBe(true);
    }
    await page.mouse.click(cx, cy - 21.5);
    await expect(box).toHaveAttribute("aria-checked", "true");
  });

  test("read-only and on keeps its mark and its dashed edge, without the fill", async ({
    page,
  }) => {
    await openPlayground(page);
    const box = specimen(page, "checkbox", "States").locator(".eulen-choice-box[data-readonly]");
    await expect(box).toHaveAttribute("aria-checked", "true");
    await expect(box).toHaveCSS("border-top-style", "dashed");
    await expect(box).toHaveCSS("border-top-color", "rgb(31, 30, 27)");
    expect(await box.evaluate((element) => getComputedStyle(element, "::before").opacity)).toBe(
      "0",
    );
    await expect(box.locator(".eulen-checkbox-indicator")).toHaveCSS("color", "rgb(31, 30, 27)");
  });

  test("in forced colors, draws every state in system colors", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await openPlayground(page);
    const forced = await page.evaluate(() => matchMedia("(forced-colors: active)").matches);
    test.skip(!forced, "this browser does not emulate forced colors");

    const system = await page.evaluate(() => {
      const probe = document.createElement("div");
      document.body.append(probe);
      const read = (color: string) => {
        probe.style.color = color;
        return getComputedStyle(probe).color;
      };
      const colors = {
        canvas: read("Canvas"),
        canvasText: read("CanvasText"),
        buttonText: read("ButtonText"),
        grayText: read("GrayText"),
      };
      probe.remove();
      return colors;
    });

    const states = specimen(page, "checkbox", "States");
    await centerInView(states);
    const boxes = states.locator(".eulen-choice-box");
    const disabled = states.locator(".eulen-choice-box[data-disabled]:not([data-checked])");
    await expect(disabled).toHaveCSS("background-color", system.canvas);
    await expect(disabled).toHaveCSS("border-top-color", system.grayText);

    const unchecked = boxes.first();
    await unchecked.hover();
    await expect(unchecked).toHaveCSS("border-top-color", system.buttonText);

    const invalid = states.locator('.eulen-choice-box[aria-invalid="true"]');
    await expect(invalid).toHaveCSS("border-top-color", system.buttonText);

    const readOnly = states.locator(".eulen-choice-box[data-readonly]");
    await expect(readOnly.locator(".eulen-checkbox-indicator")).toHaveCSS(
      "color",
      system.canvasText,
    );
  });

  test("in a form, says what is missing, then saves", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "checkbox", "In a form");
    await centerInView(form);
    await form.getByRole("button", { name: "Save reminders" }).click();
    const group = form.getByRole("group", { name: "Remind me about" });
    await expect(group).toHaveAccessibleDescription("Choose at least one reminder.");

    await form.getByRole("checkbox", { name: "Exam dates" }).click();
    await expect(group).not.toHaveAccessibleDescription("Choose at least one reminder.");
    await form.getByRole("button", { name: "Save reminders" }).click();
    await expect(toast(page, "Reminders saved")).toHaveCount(1);
  });
});

test.describe("radio", () => {
  test("moves the choice with arrow keys, toward the inline end: right in English, left in Arabic", async ({
    page,
  }) => {
    // Two page loads, in two languages: more than the default 30 s in WebKit on CI, as the test below
    // found (run 47907650403 timed out switching to Arabic).
    test.slow();
    // The Horizontal specimen starts on Easy, so the next choice is Medium.
    for (const [language, title, legend, next, forward] of [
      ["en", "Horizontal", "Quiz difficulty", "Medium", "ArrowRight"],
      ["ar", "أفقي", "مستوى الاختبار", "متوسط", "ArrowLeft"],
    ] as const) {
      await openPlayground(page, language);
      const group = specimen(page, "radio", title).getByRole("radiogroup", { name: legend });
      await centerInView(group);
      await group.getByRole("radio", { checked: true }).focus();
      await page.keyboard.press(forward);
      const chosen = group.getByRole("radio", { name: next });
      await expect(chosen).toBeChecked();
      await expect(chosen).toBeFocused();
    }
  });

  test("slides its rows' highlight under the pointer and the arrow keys, and not to rest", async ({
    page,
  }) => {
    // Two page loads, in two languages, and nine measured moves: more than the default 30 s in WebKit
    // on CI (run 47528134175 spent 7.7 s switching to Arabic alone, and timed out mid-test).
    test.slow();
    for (const [language, title, legend, side, focus, forward] of [
      ["en", "List rows", "Reading view", "Side by side", "Focus", "ArrowDown"],
      ["ar", "صفوف قائمة", "طريقة العرض", "جنبًا إلى جنب", "التركيز", "ArrowDown"],
    ] as const) {
      await openPlayground(page, language);
      const group = specimen(page, "radio", title).getByRole("radiogroup", { name: legend });
      await centerInView(group);
      const highlight = group.locator(".eulen-choice-highlight");
      await expect(highlight).toHaveAttribute("aria-hidden", "true");
      // Nothing is lit at rest, though a row is chosen.
      await expect(highlight).not.toHaveAttribute("data-visible");
      await expect(highlight).toHaveCSS("transition-duration", "0.24s, 0.24s, 0.24s, 0.12s");

      const row = (name: string) =>
        group.getByRole("radio", { name }).locator("xpath=ancestor::label[1]");
      const lies = async (name: string) => {
        await settle(highlight);
        await expect(highlight).toHaveAttribute("data-visible", "");
        const [surface, box] = await Promise.all([
          highlight.boundingBox(),
          row(name).boundingBox(),
        ]);
        if (!surface || !box) throw new Error("not drawn");
        expect(Math.abs(surface.x - box.x)).toBeLessThan(1);
        expect(Math.abs(surface.y - box.y)).toBeLessThan(1);
        expect(Math.abs(surface.width - box.width)).toBeLessThan(1);
      };

      await row(side).hover();
      await lies(side);
      await page.mouse.move(0, 0);
      await expect(highlight).not.toHaveAttribute("data-visible");

      // From the keyboard: the chosen row is first, and the arrow moves to the next and chooses it.
      await group.getByRole("radio", { checked: true }).focus();
      await page.keyboard.press(forward);
      await expect(group.getByRole("radio", { name: side })).toBeFocused();
      await lies(side);
      await page.keyboard.press(forward);
      await expect(group.getByRole("radio", { name: focus })).toBeChecked();
      await lies(focus);
    }
  });

  test("lands its dot after the fill, and the chosen card is outlined in ink", async ({ page }) => {
    await openPlayground(page);
    const cards = specimen(page, "radio", "Cards");
    await centerInView(cards);
    const summary = cards.getByRole("radio", { name: "Summary" });
    await cards.getByText("The main ideas on one page.").click();
    await expect(summary).toBeChecked();
    // A chosen dot lands once the 120 ms fill is done.
    await expect(summary.locator(".eulen-radio-dot")).toHaveCSS("transition-delay", /0\.12s/);
    const card = summary.locator("xpath=ancestor::label[1]");
    await expect(card).toHaveCSS("border-color", "rgb(31, 30, 27)");
  });

  test("in a form, says what is missing, then submits the choice", async ({ page }) => {
    await openPlayground(page);
    const form = specimen(page, "radio", "In a form");
    await centerInView(form);
    await form.getByRole("button", { name: "Start quiz" }).click();
    const group = form.getByRole("radiogroup", { name: "Quiz difficulty" });
    await expect(group).toHaveAttribute("aria-invalid", "true");

    await form.getByRole("radio", { name: "Hard" }).click();
    await expect(group).not.toHaveAttribute("aria-invalid");
    await form.getByRole("button", { name: "Start quiz" }).click();
    await expect(toast(page, "Quiz set to Hard")).toHaveCount(1);
  });
});
