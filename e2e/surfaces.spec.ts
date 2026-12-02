/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { wcagViolations } from "./axe";

/**
 * Badge, Chip and Avatar in the design playground (docs/design/components/Badge.md, Chip.md,
 * Avatar.md), in Chromium, Firefox and WebKit. The whole playground's WCAG 2.2 AA scans, in every
 * appearance and both languages, cover them too (buttons.spec.ts, appearance.spec.ts).
 */

async function openPlayground(page: Page, language: "en" | "ar" = "en") {
  await page.goto("/preview");
  // Waits by count, not `toBeVisible` (see buttons.spec.ts).
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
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

async function height(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return Math.round(box.height);
}

/** Whether the point lies on the element or inside it. */
async function hits(page: Page, element: Locator, x: number, y: number): Promise<boolean> {
  const handle = await element.elementHandle();
  return page.evaluate(
    ([target, px, py]) => {
      const found = document.elementFromPoint(px, py);
      return found !== null && target instanceof Element && target.contains(found);
    },
    [handle, x, y] as const,
  );
}

test.describe("badge", () => {
  test("draws 16, 20 and 24 px pills, a circle for one digit, and the state colors", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "badge", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, expected] of [16, 20, 24].entries()) {
      const single = rows.nth(index).locator(".eulen-badge").nth(1);
      expect(await height(single)).toBe(expected);
      const box = await single.boundingBox();
      expect(Math.round(box?.width ?? 0)).toBe(expected);
      await expect(single).toHaveCSS("font-variant-numeric", "tabular-nums");
    }

    const variants = specimen(page, "badge", "Variants");
    await expect(variants.locator('.eulen-badge[data-variant="success"]').first()).toHaveCSS(
      "background-color",
      "rgb(227, 246, 230)",
    );
    await expect(variants.locator('.eulen-badge[data-variant="success"]').first()).toHaveCSS(
      "color",
      "rgb(43, 116, 64)",
    );
    await expect(variants.locator('.eulen-badge[data-variant="brand"]').first()).toHaveCSS(
      "background-color",
      "rgb(0, 53, 208)",
    );
  });

  test("counts in either digit system, past 99 as 99+, read by what it counts", async ({
    page,
  }) => {
    await openPlayground(page);
    const counts = specimen(page, "badge", "Counts");
    await centerInView(counts);
    await counts.getByRole("button", { name: "One more" }).click();
    await expect(counts.locator(".eulen-badge-label").first()).toHaveText("9");
    await counts.getByRole("button", { name: "Set to 120" }).click();
    await expect(counts.locator(".eulen-badge-label").first()).toHaveText("99+");
    await expect(counts.getByText("120 unread")).toHaveCount(1);

    await openPlayground(page, "ar");
    const arabic = page.locator("#badge figure.pg-specimen").nth(3);
    await expect(arabic.locator(".eulen-badge-label").first()).toHaveText("٨");
  });

  test("gives a neutral badge a deeper shade on a fill, so it still reads as a pill", async ({
    page,
  }) => {
    await openPlayground(page);
    const inside = specimen(page, "badge", "Inside a button");
    await centerInView(inside);
    const onSecondary = inside
      .locator('.eulen-button[data-variant="secondary"] .eulen-badge')
      .first();
    const button = inside.locator('.eulen-button[data-variant="secondary"]').first();
    const badgeColor = await onSecondary.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    const buttonColor = await button.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(badgeColor).not.toBe(buttonColor);
  });
});

test.describe("chip", () => {
  test("draws 22, 26 and 32 px and answers to a 44 px tall target when it can be pressed", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "chip", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, expected] of [22, 26, 32].entries()) {
      expect(await height(rows.nth(index).locator(".eulen-chip").first())).toBe(expected);
    }
    // A chip on its own line (a tag), so no neighbour's target shares the space above or below.
    const tags = specimen(page, "chip", "Tags you can remove");
    await centerInView(tags);
    const small = tags.getByRole("button", { name: "Remove Biology" });
    const box = await small.boundingBox();
    if (!box) throw new Error("no chip");
    const middle = box.x + box.width / 2;
    expect(await hits(page, small, middle, box.y + box.height / 2 - 21)).toBe(true);
    expect(await hits(page, small, middle, box.y + box.height / 2 + 21)).toBe(true);
  });

  test("filters a list as a toggle button, and settles to 97% while pressed", async ({ page }) => {
    await openPlayground(page);
    const filters = specimen(page, "chip", "As filters");
    await centerInView(filters);
    const notes = filters.getByRole("button", { name: "Notes", exact: true });
    await expect(notes).toHaveAttribute("aria-pressed", "false");
    await notes.click();
    await expect(notes).toHaveAttribute("aria-pressed", "true");
    await expect(filters.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(filters.locator(".pg-filter-list li")).toHaveCount(2);
    await expect(filters.getByText("Showing 2 items")).toHaveCount(1);

    const flashcards = filters.getByRole("button", { name: "Flashcards" });
    const box = await flashcards.boundingBox();
    if (!box) throw new Error("no chip");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect(flashcards).toHaveCSS("scale", "0.97");
    await page.mouse.up();
    await expect(flashcards).toHaveCSS("scale", "none");
  });

  test("removes a tag from its whole surface, moves focus on, and undoes from the toast", async ({
    page,
  }) => {
    await openPlayground(page);
    const tags = specimen(page, "chip", "Tags you can remove");
    await centerInView(tags);
    await tags.getByRole("button", { name: "Remove Exam" }).focus();
    await page.keyboard.press("Enter");
    await expect(tags.getByRole("button", { name: "Remove Exam" })).toHaveCount(0);
    await expect(tags.getByRole("button", { name: "Remove Lecture 7" })).toBeFocused();

    const toast = page.locator(".eulen-toast").filter({ hasText: "Removed Exam" });
    await expect(toast).toHaveCount(1);
    await page.keyboard.press("F6");
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(tags.getByRole("button", { name: "Remove Exam" })).toHaveCount(1);
  });

  test("marks the current page on a link and drops a disabled link's address", async ({ page }) => {
    await openPlayground(page);
    const links = specimen(page, "chip", "As links");
    await centerInView(links);
    await expect(links.getByRole("link", { name: "Notes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await links.getByRole("link", { name: "Reading list" }).click();
    await expect(links.getByRole("link", { name: "Reading list" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(links.getByRole("link", { name: "Notes" })).not.toHaveAttribute("aria-current");
    const archive = links.getByRole("link", { name: "Archive" });
    await expect(archive).not.toHaveAttribute("href");
    await expect(archive).toHaveAttribute("aria-disabled", "true");
  });

  test("sweeps its glint every two seconds, and holds still when motion is reduced", async ({
    page,
  }) => {
    await openPlayground(page);
    const label = specimen(page, "chip", "Shimmer")
      .locator(".eulen-chip-label[data-shimmer]")
      .first();
    await centerInView(label);
    await expect(label).toHaveCSS("animation-duration", "2s");
    await expect(label).toHaveCSS("animation-iteration-count", "infinite");

    await page.getByRole("button", { name: "Reduced" }).click();
    await expect(label).toHaveCSS("animation-name", "none");
    await expect(label).toHaveCSS("background-image", "none");
  });

  test("keeps Arabic chips in their own case and direction", async ({ page }) => {
    await openPlayground(page, "ar");
    const chip = page.locator("#chip .eulen-chip[data-uppercase]").first();
    await expect(chip).toHaveCSS("text-transform", "none");
    await expect(chip).toHaveCSS("letter-spacing", "normal");
  });
});

test.describe("avatar", () => {
  test("draws 24, 32, 40, 48, 64 and 96 px, round and square", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "avatar", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, expected] of [24, 32, 40, 48, 64, 96].entries()) {
      expect(await height(rows.nth(index).locator(".eulen-avatar").first())).toBe(expected);
    }
    await expect(rows.nth(5).locator('.eulen-avatar[data-shape="square"]')).toHaveCSS(
      "border-radius",
      "28%",
    );
  });

  test("fades a picture in, and keeps the initials when one fails", async ({ page }) => {
    await openPlayground(page);
    const fallbacks = specimen(page, "avatar", "Pictures and fallbacks");
    await centerInView(fallbacks);
    const picture = fallbacks.locator(".eulen-avatar-image").first();
    await expect(picture).toHaveAttribute("data-loaded", "");
    await expect(picture).toHaveCSS("opacity", "1");
    const failed = fallbacks.getByRole("img", { name: "Omar Nasser" });
    await expect(failed.locator(".eulen-avatar-image")).toHaveCount(0);
    await expect(failed).toHaveText("ON");
  });

  test("sets the presence dot at the inline-end corner, mirrored in Arabic", async ({ page }) => {
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      const avatar = page.locator('#avatar .eulen-avatar[data-status="online"]').first();
      await centerInView(avatar);
      const box = await avatar.boundingBox();
      const dot = await avatar.locator(".eulen-avatar-status").boundingBox();
      if (!box || !dot) throw new Error("no avatar");
      const center = dot.x + dot.width / 2;
      if (language === "en") expect(center).toBeGreaterThan(box.x + box.width / 2);
      else expect(center).toBeLessThan(box.x + box.width / 2);
      expect(dot.y + dot.height / 2).toBeGreaterThan(box.y + box.height / 2);
    }
  });

  test("counts the rest of a group and lifts the avatar under the mouse", async ({ page }) => {
    await openPlayground(page);
    const group = specimen(page, "avatar", "Group").locator(".eulen-avatar-group").first();
    await centerInView(group);
    await expect(group.getByRole("img", { name: "and 2 more" })).toHaveText("+2");
    const members = group.locator(".eulen-avatar");
    const second = members.nth(1);
    const before = await second.boundingBox();
    if (!before) throw new Error("no avatar");
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await expect(second).toHaveCSS("z-index", "100");
    await expect.poll(async () => (await second.boundingBox())?.y ?? 0).toBeLessThan(before.y - 2);
    await page.mouse.move(0, 0);
    await expect
      .poll(async () => Math.round((await second.boundingBox())?.y ?? 0))
      .toBe(Math.round(before.y));
  });

  test("fits a 320 px wide screen with no sideways scroll, in both languages", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      for (const id of ["badge", "chip", "avatar"]) {
        const section = page.locator(`#${id}`);
        await centerInView(section);
        const overflow = await section.evaluate((element) => {
          const width = document.documentElement.clientWidth;
          return [...element.querySelectorAll<HTMLElement>("*")]
            .filter((child) => {
              const box = child.getBoundingClientRect();
              return box.width > 0 && (box.right > width + 1 || box.left < -1);
            })
            .map((child) => child.className);
        });
        expect(overflow).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
    }
  });

  test("passes WCAG 2.2 AA with every surface section in view, in both languages", async ({
    page,
  }) => {
    // Two scans of the whole playground, one per language (as buttons.spec.ts does).
    test.slow();
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      await centerInView(page.locator("#avatar"));
      expect(await wcagViolations(page)).toEqual([]);
    }
  });
});
