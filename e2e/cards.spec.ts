/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { WCAG_TAGS } from "./axe";

/**
 * Card, Announcement and Action Card in the design playground (docs/design/components/Card.md,
 * Announcement.md, ActionCard.md), in Chromium, Firefox and WebKit. The whole playground's WCAG 2.2 AA
 * scans, in every appearance and both languages, cover them too (buttons.spec.ts, appearance.spec.ts).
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

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not on screen");
  return found;
}

test.describe("card", () => {
  test("is flat: a hairline or a fill, never a shadow, with 12, 16 and 24 px of padding", async ({
    page,
  }) => {
    await openPlayground(page);
    const variants = specimen(page, "card", "Variants");
    await centerInView(variants);
    const outline = variants.locator('.eulen-card[data-variant="outline"]');
    const filled = variants.locator('.eulen-card[data-variant="filled"]');
    await expect(outline).toHaveCSS("border-top-color", "rgb(222, 220, 216)");
    await expect(outline).toHaveCSS("background-color", "rgb(250, 249, 247)");
    await expect(filled).toHaveCSS("background-color", "rgb(239, 236, 232)");
    for (const card of [outline, filled]) await expect(card).toHaveCSS("box-shadow", "none");

    const sizes = specimen(page, "card", "Sizes");
    for (const [index, padding] of ["12px", "16px", "24px"].entries()) {
      await expect(sizes.locator(".eulen-card").nth(index)).toHaveCSS("padding-top", padding);
    }
  });

  test("keeps a row of compact cards at one height, and bleeds media to the card's edges", async ({
    page,
  }) => {
    await openPlayground(page);
    const compact = specimen(page, "card", "Compact cards");
    await centerInView(compact);
    const heights = await compact
      .locator(".eulen-card")
      .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);

    const media = specimen(page, "card", "Media");
    const bleedCard = media.locator(".eulen-card").nth(1);
    const cardBox = await box(bleedCard);
    const bleedBox = await box(bleedCard.locator(".eulen-card-media"));
    // Inside the 1 px border, edge to edge.
    expect(Math.round(bleedBox.x - cardBox.x)).toBe(1);
    expect(Math.round(cardBox.width - bleedBox.width)).toBe(2);
    expect(Math.round(bleedBox.y - cardBox.y)).toBe(1);
    const insetCard = media.locator(".eulen-card").first();
    const insetBox = await box(insetCard.locator(".eulen-card-media"));
    expect(Math.round(insetBox.x - (await box(insetCard)).x)).toBe(17);
  });

  test("answers anywhere on a link card, while its menu stays a button of its own", async ({
    page,
    browserName,
  }) => {
    await openPlayground(page);
    const interactive = specimen(page, "card", "As a link or a button");
    await centerInView(interactive);
    const card = interactive.locator(".eulen-card").first();
    const cardBox = await box(card);

    // A point in the picture, far from the title, is still the link.
    await page.mouse.click(cardBox.x + 24, cardBox.y + 24);
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Opened Photosynthesis" }),
    ).toHaveCount(1);

    // The menu in the corner opens its menu, and the link does not follow.
    await interactive.getByRole("button", { name: "More actions for Photosynthesis" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Opened Photosynthesis" }),
    ).toHaveCount(1);

    // Hovered, the card fills; focused by keyboard, the card carries the ring.
    await page.mouse.move(cardBox.x + 24, cardBox.y + 24);
    await expect(card).toHaveCSS("background-color", "rgb(239, 236, 232)");
    await page.mouse.move(0, 0);
    // Back from the menu button to the link by keyboard. WebKit does not tab to links by default, so
    // there the link is focused right after a key press, which shows focus-visible as Tab would.
    if (browserName === "webkit") {
      await page.keyboard.press("Shift");
      await interactive.getByRole("link", { name: "Photosynthesis" }).focus();
    } else {
      await interactive.getByRole("button", { name: "More actions for Photosynthesis" }).focus();
      await page.keyboard.press("Shift+Tab");
    }
    await expect(interactive.getByRole("link", { name: "Photosynthesis" })).toBeFocused();
    await expect(card).toHaveCSS("outline-style", "solid");
    await expect(card).toHaveCSS("outline-width", "2px");
  });

  test("runs a button card from anywhere on it, and a disabled one from nowhere", async ({
    page,
  }) => {
    await openPlayground(page);
    const states = specimen(page, "card", "States");
    await centerInView(states);
    const buttonCard = states.locator(".eulen-card").nth(2);
    const buttonBox = await box(buttonCard);
    await page.mouse.click(buttonBox.x + buttonBox.width - 12, buttonBox.y + buttonBox.height - 8);
    await expect(page.locator(".eulen-toast").filter({ hasText: "Review started" })).toHaveCount(1);

    const disabled = states.getByRole("button", { name: "Practice quiz" });
    await expect(disabled).toBeDisabled();
    await expect(disabled).toHaveAccessibleDescription("Add a reading to this course first.");
  });
});

test.describe("announcement", () => {
  test("closes by fading, then closing its space, and moves focus to the next control", async ({
    page,
  }) => {
    await openPlayground(page);
    const controlled = specimen(page, "announcement", "Controlled");
    await centerInView(controlled);
    const region = controlled.getByRole("region", { name: "Answers show their sources" });
    const below = controlled.getByText("What sits below the announcement moves up when it closes.");
    // Measured from the example's own top, so a scroll that focus causes does not count.
    const offset = async () => (await box(below)).y - (await box(controlled)).y;
    // Text shows in the fallback font until the web fonts arrive (`font-display: swap`), and wraps
    // differently there: the place to come back to is where it rests in its own font.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const before = await offset();

    // While it leaves it is still there, closed and out of reach. Read in the page the moment it
    // closes: it is gone within about a third of a second, sooner than the next step of a test on a
    // busy machine can be sure to look.
    const closing = await region.evaluateHandle((element) => ({
      drawn: new Promise<[string | undefined, boolean]>((resolve) => {
        new MutationObserver((_, observer) => {
          if (element.dataset["state"] !== "closed") return;
          observer.disconnect();
          resolve([element.dataset["state"], element.hasAttribute("inert")]);
        }).observe(element, { attributes: true, attributeFilter: ["data-state", "inert"] });
      }),
    }));
    await region.getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("Enter");
    expect(await closing.evaluate(({ drawn }) => drawn)).toEqual(["closed", true]);
    await expect(region).toHaveCount(0);
    expect(await offset()).toBeLessThan(before - 40);
    await expect(page.locator(":focus")).toHaveCount(1);
    await expect(page.locator("body")).not.toBeFocused();

    // The page shows it again: it opens from nothing back to where it was.
    const toggle = controlled.getByRole("switch", { name: "Show the tip" });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await toggle.click();
    await expect(region).toHaveAttribute("data-state", "open");
    await expect.poll(async () => Math.round(await offset())).toBe(Math.round(before));
  });

  test("only fades when motion is reduced, and the space goes with it", async ({ page }) => {
    await openPlayground(page);
    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    const parts = specimen(page, "announcement", "Parts");
    await centerInView(parts);
    // The first row's own: once it is gone, a bare `first()` would find the next one.
    const region = parts.locator(".pg-row").first().getByRole("region");
    const card = region.locator(".eulen-announcement-card");
    await expect(card).toHaveCSS("translate", "none");
    await expect(card).toHaveCSS("filter", "none");
    await expect(card).toHaveCSS("transition-duration", "0.15s");
    await region.getByRole("button", { name: "Close" }).click();
    await expect(region).toHaveCount(0);
    await expect(parts.getByRole("button", { name: "Show it again" })).toHaveCount(1);
  });

  test("sits in a sidebar's footer at its width, and floats in a page corner", async ({ page }) => {
    await openPlayground(page);
    const sidebar = specimen(page, "announcement", "In a sidebar footer");
    await centerInView(sidebar);
    const bar = sidebar.locator(".pg-sidebar");
    const region = sidebar.getByRole("region", { name: "Sounds you can turn off" });
    const barBox = await box(bar);
    const regionBox = await box(region);
    expect(Math.round(barBox.width - regionBox.width)).toBe(26);
    expect(Math.round(barBox.y + barBox.height - (regionBox.y + regionBox.height))).toBe(13);
    await expect(region.getByRole("link", { name: "Sound settings" })).toHaveAttribute(
      "href",
      "#sound",
    );

    const corner = specimen(page, "announcement", "In a page corner");
    await expect(corner.locator(".eulen-announcement-card")).not.toHaveCSS("box-shadow", "none");
  });
});

test.describe("action card", () => {
  test("draws 96 × 104 and 120 × 128 px tiles, and settles to 97% while pressed", async ({
    page,
  }) => {
    await openPlayground(page);
    const sizes = specimen(page, "action-card", "Sizes");
    await centerInView(sizes);
    const rows = sizes.locator(".pg-row");
    for (const [index, [width, height]] of [
      [96, 104],
      [120, 128],
    ].entries()) {
      const card = rows.nth(index).locator(".eulen-action-card").first();
      const cardBox = await box(card);
      expect([Math.round(cardBox.width), Math.round(cardBox.height)]).toEqual([width, height]);
    }

    const card = rows.nth(1).getByRole("button", { name: "New note" });
    const cardBox = await box(card);
    await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + cardBox.height / 2);
    await page.mouse.down();
    await expect(card).toHaveCSS("scale", "0.97");
    await page.mouse.up();
    await expect(card).toHaveCSS("scale", "none");
  });

  test("filters a list one kind at a time, as a toggle button", async ({ page }) => {
    await openPlayground(page);
    const filter = specimen(page, "action-card", "As a filter");
    await centerInView(filter);
    const notes = filter.getByRole("button", { name: "Notes" });
    await expect(notes).toHaveAttribute("aria-pressed", "false");
    await notes.click();
    await expect(notes).toHaveAttribute("aria-pressed", "true");
    await expect(filter.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(filter.locator(".pg-filter-list li")).toHaveCount(2);
    await expect(filter.getByText("Showing 2 items")).toHaveCount(1);
  });

  test("marks the current page on a link, and drops a disabled link's address", async ({
    page,
  }) => {
    await openPlayground(page);
    const links = specimen(page, "action-card", "As links");
    await centerInView(links);
    await links.getByRole("link", { name: "Flashcards" }).click();
    await expect(links.getByRole("link", { name: "Flashcards" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(links.getByRole("link", { name: "Notes" })).not.toHaveAttribute("aria-current");

    const disabled = specimen(page, "action-card", "Disabled");
    const archive = disabled.getByRole("link", { name: "Archive" });
    await expect(archive).not.toHaveAttribute("href");
    await expect(archive).toHaveAttribute("aria-disabled", "true");
    await expect(disabled.getByRole("button", { name: "Unavailable" })).toBeDisabled();
  });

  test("opens its menu over the card, keeps the choice on a click, and returns focus", async ({
    page,
  }) => {
    await openPlayground(page);
    const menus = specimen(page, "action-card", "Opens a menu");
    await centerInView(menus);
    const card = menus.getByRole("button", { name: "Sort by: Newest first" });
    const cardBox = await box(card);
    await card.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    // The click that opened it chose nothing, though the menu now lies under the pointer.
    await expect(menu.getByRole("menuitemradio", { name: "Newest first" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect.poll(async () => Math.abs((await box(menu)).y - cardBox.y)).toBeLessThanOrEqual(1);
    await menu.getByRole("menuitemradio", { name: "Title" }).click();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    const renamed = menus.getByRole("button", { name: "Sort by: Title" });
    await expect(renamed).toBeFocused();
  });

  test("plays its video once by itself, and holds it still when motion is reduced", async ({
    page,
  }) => {
    await openPlayground(page);
    const media = specimen(page, "action-card", "Icon, picture and video");
    await centerInView(media);
    const video = media.locator("video");
    await expect(video).toHaveJSProperty("muted", true);
    await expect(video).toHaveJSProperty("loop", false);
    await expect(media.locator("img")).toHaveAttribute("alt", "");

    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    await expect(video).toHaveJSProperty("paused", true);
  });

  test("fits a 320 px wide screen with no sideways scroll, in both languages", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language);
      for (const id of ["card", "announcement", "action-card"]) {
        const section = page.locator(`#${id}`);
        await centerInView(section);
        const overflow = await section.evaluate((element) => {
          const width = document.documentElement.clientWidth;
          return [...element.querySelectorAll<HTMLElement>("*")]
            .filter((child) => {
              const found = child.getBoundingClientRect();
              return found.width > 0 && (found.right > width + 1 || found.left < -1);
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
});

test("the three sections pass WCAG 2.2 AA, in both languages", async ({ page }) => {
  test.slow();
  for (const language of ["en", "ar"] as const) {
    await openPlayground(page, language);
    for (const id of ["card", "announcement", "action-card"]) {
      await centerInView(page.locator(`#${id}`));
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .include(`#${id}`)
        .analyze();
      expect({ id, language, violations: results.violations }).toEqual({
        id,
        language,
        violations: [],
      });
    }
  }
});
