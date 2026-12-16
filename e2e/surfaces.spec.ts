/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { wcagViolations } from "./axe";
import { rem } from "./scale";

/**
 * Badge, Chip and Avatar in the design playground (docs/design/components/Badge.md, Chip.md,
 * Avatar.md), in Chromium, Firefox and WebKit. The whole playground's WCAG 2.2 AA scans, in every
 * appearance and both languages, cover them too (buttons.spec.ts, appearance.spec.ts).
 */

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts), and several of
// these tests load it twice, in each language.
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

async function height(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return box.height;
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
  test("draws 1, 1.25 and 1.5 rem pills, a circle for one digit, and the state colors", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "badge", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, size] of [1, 1.25, 1.5].entries()) {
      const single = rows.nth(index).locator(".eulen-badge").nth(1);
      expect(await height(single)).toBeCloseTo(rem(size), 0);
      const box = await single.boundingBox();
      expect(box?.width ?? 0).toBeCloseTo(rem(size), 0);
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
  test("draws 1.375, 1.625 and 2 rem and answers to a 44 px tall target when it can be pressed", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "chip", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, size] of [1.375, 1.625, 2].entries()) {
      expect(await height(rows.nth(index).locator(".eulen-chip").first())).toBeCloseTo(
        rem(size),
        0,
      );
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

  test("sweeps a soft light twice in its reading direction, then rests, and holds still when motion is reduced", async ({
    page,
  }) => {
    // Two page loads, in two languages: more than the default 30 s in WebKit.
    test.slow();
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      const label = page.locator("#chip .eulen-chip-label[data-shimmer]").first();
      await centerInView(label);
      await expect(label).toHaveAttribute("data-shimmer", "brief");
      await expect(label).toHaveCSS("animation-duration", "2.4s");
      // Two loops of 2.4 s: it rests within WCAG 2.2.2's 5 s (09-motion.md §2).
      await expect(label).toHaveCSS("animation-iteration-count", "2");
      await expect(label).toHaveCSS(
        "animation-name",
        language === "en" ? "eulen-shimmer" : "eulen-shimmer-rtl",
      );
      // The words rest in the label's own color, drawn through the clipped background, and the band
      // moves them only toward the strongest ink, so they never lose contrast.
      const colors = await label.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          color: style.color,
          ground: style.backgroundColor,
          fill: style.webkitTextFillColor,
        };
      });
      expect(colors.ground).toBe(colors.color);
      expect(colors.fill).toBe("rgba(0, 0, 0, 0)");

      // The band travels from the start edge to the end edge in the label's reading direction.
      const { positions, finishes } = await label.evaluate((element) => {
        // Start the brief shimmer over, so the samples do not depend on how long the page has been
        // open (it rests after 4.8 s).
        if (!(element instanceof HTMLElement)) throw new Error("not an HTML element");
        element.style.animation = "none";
        void element.offsetWidth;
        element.style.animation = "";
        const animation = element.getAnimations()[0];
        if (!animation) throw new Error("no shimmer animation");
        animation.pause();
        const style = getComputedStyle(element);
        const band = Number.parseFloat(style.backgroundSize);
        const width = element.getBoundingClientRect().width;
        // The band's start edge in px, from a position such as "calc(50% - 60px)".
        const at = (ms: number) => {
          animation.currentTime = ms;
          const terms = getComputedStyle(element)
            .backgroundPositionX.replace(/^calc\((.*)\)$/, "$1")
            .replaceAll(/\s-\s/g, "+-")
            .replaceAll(/\s/g, "")
            .split("+");
          return terms.reduce((sum, term) => {
            const value = Number.parseFloat(term);
            return sum + (term.endsWith("%") ? (value / 100) * (width - band) : value);
          }, 0);
        };
        const samples = { start: at(0), middle: at(800), end: at(1599), resting: at(2000) };
        // After two loops it has finished, and the band rests out of sight.
        animation.currentTime = 4800;
        const timing = animation.effect?.getComputedTiming();
        const finished = timing?.endTime === 4800 && timing.progress === null;
        return { positions: samples, finishes: finished };
      });
      expect(finishes).toBe(true);
      const { start, middle, end, resting } = positions;
      if (language === "en") {
        expect(start).toBeLessThan(middle);
        expect(middle).toBeLessThan(end);
      } else {
        expect(start).toBeGreaterThan(middle);
        expect(middle).toBeGreaterThan(end);
      }
      expect(resting).toBeCloseTo(end, 0);
    }

    await openPlayground(page);
    await page.getByRole("button", { name: "Reduced" }).click();
    const label = page.locator("#chip .eulen-chip-label[data-shimmer]").first();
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
  test("draws 1.5, 2, 2.5, 3, 4 and 6 rem, round and square", async ({ page }) => {
    await openPlayground(page);
    const sizes = specimen(page, "avatar", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, size] of [1.5, 2, 2.5, 3, 4, 6].entries()) {
      expect(await height(rows.nth(index).locator(".eulen-avatar").first())).toBeCloseTo(
        rem(size),
        0,
      );
    }
    await expect(rows.nth(5).locator('.eulen-avatar[data-shape="square"]')).toHaveCSS(
      "border-radius",
      "28%",
    );
  });

  test("shows initials without a picture, Arabic letters kept apart", async ({ page }) => {
    await openPlayground(page);
    const initials = specimen(page, "avatar", "Initials");
    await centerInView(initials);
    await expect(initials.getByRole("img", { name: "Omar Nasser" })).toHaveText("ON");
    await expect(initials.getByRole("img", { name: "Rami" })).toHaveText("R");
    await expect(initials.locator("img")).toHaveCount(0);

    await openPlayground(page, "ar");
    await expect(page.getByRole("img", { name: "نورة الخليل" }).first()).toHaveText("ن‌خ");
  });

  test("shows a picture over the initials once it loads, and keeps the initials when it cannot", async ({
    page,
  }) => {
    await openPlayground(page);
    const pictures = specimen(page, "avatar", "Pictures");
    await centerInView(pictures);
    const shown = pictures.getByRole("img", { name: "Lina Farah" });
    await expect(shown).toHaveAttribute("data-picture", "shown");
    await expect(shown.locator("img")).toHaveCSS("opacity", "1");
    // The same box with a picture or without: nothing moves when one arrives.
    expect(await height(shown)).toBeCloseTo(rem(3), 0);

    const missing = pictures.getByRole("img", { name: "Nora Khalil" });
    await expect(missing).toHaveText("NK");
    await expect(missing.locator("img")).toHaveCount(0);
    await expect(missing).not.toHaveAttribute("data-picture");
    expect(await height(missing)).toBeCloseTo(rem(3), 0);
  });

  test("tells presence by shape and name, at the lower inline-end corner in both directions", async ({
    page,
  }) => {
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      const presence = specimen(page, "avatar", language === "en" ? "Presence" : "الحضور");
      await centerInView(presence);
      const names =
        language === "en"
          ? ["Lina Farah, online", "Sami Haddad, away", "Nora Khalil, busy", "Omar Nasser, offline"]
          : ["لينا فرح، متصل", "سامي حداد، غير نشط", "نورة الخليل، مشغول", "عمر ناصر، غير متصل"];
      for (const name of names) {
        await expect(presence.getByRole("img", { name }).first()).toBeVisible();
      }
      const avatar = presence.getByRole("img", { name: names[0] ?? "" }).first();
      const mark = avatar.locator(".eulen-avatar-presence");
      const box = await avatar.boundingBox();
      const dot = await mark.boundingBox();
      if (!box || !dot) throw new Error("no presence mark");
      // Lower corner, on the inline-end side: right in English, left in Arabic.
      expect(dot.y + dot.height / 2).toBeGreaterThan(box.y + box.height * 0.7);
      const centre = dot.x + dot.width / 2;
      if (language === "en") expect(centre).toBeGreaterThan(box.x + box.width * 0.7);
      else expect(centre).toBeLessThan(box.x + box.width * 0.3);
      // Each state its own shape: the away and busy marks draw a cut-out, offline a ring.
      const shapes = await presence
        .locator(".pg-row")
        .first()
        .locator(".eulen-avatar-presence")
        .evaluateAll((marks) =>
          marks.map((element) => ({
            state: element.getAttribute("data-presence"),
            cut: getComputedStyle(element, "::after").content !== "none",
            ring: getComputedStyle(element).borderTopStyle === "solid",
          })),
        );
      expect(shapes).toEqual([
        { state: "online", cut: false, ring: false },
        { state: "away", cut: true, ring: false },
        { state: "busy", cut: true, ring: false },
        { state: "offline", cut: false, ring: true },
      ]);
    }
  });

  test("keeps every presence shape in forced colors", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "forced colors are emulated in Chromium only");
    await page.emulateMedia({ forcedColors: "active" });
    await openPlayground(page);
    const marks = specimen(page, "avatar", "Presence").locator(".eulen-avatar-presence");
    await centerInView(marks.first());
    const marks4 = await marks.evaluateAll((elements) =>
      elements.slice(0, 4).map((element) => {
        const style = getComputedStyle(element);
        return { adjust: style.forcedColorAdjust, color: style.color };
      }),
    );
    // One system color for every state: in forced colors the shape alone tells them apart.
    expect(marks4.map((mark) => mark.adjust)).toEqual(["none", "none", "none", "none"]);
    expect(new Set(marks4.map((mark) => mark.color)).size).toBe(1);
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

  test("passes WCAG 2.2 AA in its section, in both languages", async ({ page }) => {
    // The avatar's own section, as every component's scan is (`wcagViolations`' `within`): the whole
    // playground is scanned in every appearance by appearance.spec.ts. Scanned whole here, twice, it
    // took 1.5 minutes in WebKit locally and passed its 180 s limit on CI's runners. The page is still
    // loaded twice and switched to Arabic once, which redraws every section: 49 s in WebKit locally,
    // and CI's runners take about twice as long, so the limit stays at 180 s.
    test.setTimeout(180_000);
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      await centerInView(page.locator("#avatar"));
      expect(await wcagViolations(page, [], ["#avatar"])).toEqual([]);
    }
  });
});
