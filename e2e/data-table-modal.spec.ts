/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { WCAG_TAGS, wcagViolations } from "./axe";
import { REQUEST_MS } from "../src/preview/tableData";
import { settle } from "./settle";
import { rem } from "./scale";

declare global {
  interface Window {
    /** Lets the stand-in server's held answers land (the server-side table's test, below). */
    releaseHeldAnswers?: () => void;
  }
}

/**
 * The Data Table and the Modal in the design playground (docs/design/components/DataTable.md,
 * Modal.md), in Chromium, Firefox and WebKit. The whole playground's WCAG 2.2 AA scans, in every
 * appearance and both languages, cover them too (appearance.spec.ts).
 */

/** A busy machine can take several seconds to start the playground or turn it to Arabic. */
const SLOW = { timeout: 15_000 };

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

/** The text of each body row's first data cell, in order. */
function firstCells(table: Locator) {
  return table
    .locator("tbody tr[data-row-id]")
    .evaluateAll((rows) =>
      rows.map((row) => row.querySelector("td:not(.eulen-data-table-select)")?.textContent ?? ""),
    );
}

test.describe("data table", () => {
  test("sorts from a header with aria-sort, and the rows glide to their new places", async ({
    page,
  }) => {
    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Filters and selection");
    await centerInView(example);
    const table = example.getByRole("table", { name: "Readings" });
    const header = table.getByRole("columnheader", { name: "Title" });
    await expect(header).not.toHaveAttribute("aria-sort");

    // Pressed and read back in one frame: rows that stayed start from where they were drawn.
    const moved = await table
      .getByRole("button", { name: "Title" })
      .evaluate(async (button: HTMLElement) => {
        button.click();
        await new Promise(requestAnimationFrame);
        return [...document.querySelectorAll<HTMLElement>("#data-table tbody tr[data-row-id]")]
          .filter((row) => row.closest("figure") === button.closest("figure"))
          .some((row) => getComputedStyle(row).transform !== "none");
      });
    expect(moved).toBe(true);
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    const sorted = await firstCells(table);
    expect(sorted).toEqual(sorted.toSorted((a, b) => a.localeCompare(b)));
    // At rest, nothing is left displaced.
    await expect
      .poll(() =>
        table
          .locator("tbody tr[data-row-id]")
          .evaluateAll((rows) => rows.every((row) => getComputedStyle(row).transform === "none")),
      )
      .toBe(true);
  });

  test("changes order at once when motion is reduced", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    const example = specimen(page, "data-table", "Filters and selection");
    await centerInView(example);
    const moved = await example
      .getByRole("button", { name: "Pages" })
      .evaluate(async (button: HTMLElement) => {
        button.click();
        await new Promise(requestAnimationFrame);
        return [
          ...(button.closest("figure")?.querySelectorAll<HTMLElement>("tbody tr") ?? []),
        ].some((row) => getComputedStyle(row).transform !== "none");
      });
    expect(moved).toBe(false);
  });

  test("selects by keyboard, archives the rows, and brings them back with Undo", async ({
    page,
    browserName,
  }) => {
    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Filters and selection");
    await centerInView(example);
    const table = example.getByRole("table", { name: "Readings" });
    await expect(example.getByText("1–6 of 18 rows")).toHaveCount(1);

    const dna = table.getByRole("checkbox", { name: "Select DNA replication" });
    await dna.focus();
    await page.keyboard.press("Space");
    await expect(dna).toBeChecked();
    await expect(
      table.getByRole("checkbox", { name: "Select every row on this page" }),
    ).toHaveAttribute("aria-checked", "mixed");
    await expect(example.getByText("1 row selected")).toHaveCount(2);

    await example.getByRole("button", { name: "Archive" }).click();
    await expect(table.getByRole("cell", { name: "DNA replication", exact: true })).toHaveCount(0);
    await expect(example.getByText("1–6 of 17 rows")).toHaveCount(1);
    const toast = page.locator(".eulen-toast").filter({ hasText: "Archived 1 reading" });
    await expect(toast).toHaveCount(1);
    // WebKit runs the click before the toast settles where the pointer is; the action is a button.
    await toast.getByRole("button", { name: "Undo" }).click({ force: browserName === "webkit" });
    await expect(table.getByRole("cell", { name: "DNA replication", exact: true })).toHaveCount(1);
  });

  test("filters by kind, and a search that finds nothing offers to clear it", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Filters and selection");
    await centerInView(example);
    // The filter, not the column's sort button of the same name.
    const kind = example.getByRole("button", { name: "Kind", exact: true, expanded: false });
    await kind.click();
    await page.getByRole("menuitemcheckbox", { name: /^Notes/ }).click();
    await page.keyboard.press("Escape");
    await expect(example.getByRole("button", { name: "Kind 1 chosen" })).toHaveCount(1);
    await expect(example.getByText("1–4 of 4 rows")).toHaveCount(1);

    const search = example.getByRole("searchbox", { name: "Search the table" });
    await search.fill("zebra");
    await expect(example.getByText("No results for “zebra”")).toHaveCount(1);
    await example.getByRole("button", { name: "Clear search and filters" }).click();
    await expect(search).toHaveValue("");
    await expect(search).toBeFocused();
    await expect(example.getByText("1–6 of 18 rows")).toHaveCount(1);
  });

  test("shows and hides columns from its menu", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Filters and selection");
    await centerInView(example);
    await example.getByRole("button", { name: "Columns" }).click();
    await page.getByRole("menuitemcheckbox", { name: "Kind" }).click();
    await page.keyboard.press("Escape");
    await expect(example.getByRole("columnheader", { name: "Kind" })).toHaveCount(0);
  });

  test("keeps the dense table's header in place while its body scrolls", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Dense, with a header that stays");
    await centerInView(example);
    const scroll = example.locator(".eulen-data-table-scroll");
    const header = example.getByRole("columnheader", { name: "Title" });
    const top = (await box(scroll)).y;
    await scroll.evaluate((element) => element.scrollTo({ top: 200, behavior: "instant" }));
    await expect.poll(async () => Math.round((await box(header)).y - top)).toBe(0);
    // 2.25 rem, as the layout lays it out: to within a pixel's fraction.
    const rowHeight = await example
      .locator("tbody tr")
      .first()
      .evaluate((row) => Number.parseFloat(getComputedStyle(row).height));
    expect(rowHeight).toBeCloseTo(rem(2.25), 1);
    await expect(scroll).toHaveAttribute("tabindex", "0");
  });

  test("tells a load from no rows yet, and a search that found nothing", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Loading and empty");
    await centerInView(example);
    await example.getByRole("button", { name: "Loading", exact: true }).click();
    await expect(example.getByRole("table")).toHaveAttribute("aria-busy", "true");
    await expect(example.locator(".eulen-data-table-state[data-kind='pending']")).toHaveCount(1);

    await example.getByRole("button", { name: "No rows yet", exact: true }).click();
    await expect(example.getByText("No readings yet")).toHaveCount(1);
    await example.getByRole("button", { name: "Add a reading" }).click();
    await expect(example.locator("tbody tr[data-row-id]")).toHaveCount(5);
  });

  test("asks a server for each page, keeps the rows while it waits, and recovers from a failure", async ({
    page,
  }) => {
    // The page's stand-in server answers after a timer of REQUEST_MS (src/preview/tableData.ts). The
    // test holds every timer of that length on the page and lets the held ones run only once the wait
    // has been checked, so it does not race the answer, however fast or slow the machine is. Other
    // playground sections that happen to wait as long (the Bar Chart's and the Usage Meter's simulated
    // loads) are held and released with the answers too; that is harmless, as this test checks only
    // the server-side table. Timers of any other length run as usual.
    await page.addInitScript((requestMs) => {
      const held: (() => void)[] = [];
      const setTimeoutAsUsual = window.setTimeout.bind(window);
      window.releaseHeldAnswers = () => {
        for (const answer of held.splice(0)) answer();
      };
      Reflect.set(
        window,
        "setTimeout",
        (handler: TimerHandler, ms?: number, ...args: unknown[]) => {
          if (ms !== requestMs || typeof handler !== "function") {
            return setTimeoutAsUsual(handler, ms, ...args);
          }
          held.push(() => {
            handler(...args);
          });
          return 0;
        },
      );
    }, REQUEST_MS);
    /** Lets the answers held so far land, as soon as the request has been asked. */
    const answer = async (landed: () => Promise<void>) => {
      await expect(async () => {
        await page.evaluate(() => window.releaseHeldAnswers?.());
        await landed();
      }).toPass();
    };

    await openPlayground(page, "en", SLOW);
    const example = specimen(page, "data-table", "Server-side data");
    await centerInView(example);
    const table = example.getByRole("table", { name: "Practice quizzes" });
    await answer(async () => {
      await expect(table.getByRole("cell", { name: "Practice quiz 1", exact: true })).toHaveCount(
        1,
        { timeout: 250 },
      );
    });
    await expect(table).toHaveAttribute("aria-rowcount", "58");

    // While the next page is on its way, the rows already shown stay.
    await example.getByRole("button", { name: "Next page" }).click();
    await expect(table).toHaveAttribute("aria-busy", "true");
    await expect(table.getByRole("cell", { name: "Practice quiz 1", exact: true })).toHaveCount(1);
    await answer(async () => {
      await expect(table.getByRole("cell", { name: "Practice quiz 11", exact: true })).toHaveCount(
        1,
        { timeout: 250 },
      );
    });
    await expect(table).not.toHaveAttribute("aria-busy");

    await example.getByRole("switch", { name: "Fail the next request" }).click();
    await example.getByRole("button", { name: "Next page" }).click();
    await answer(async () => {
      await expect(example.getByRole("alert")).toHaveText(/These rows didn’t load/, {
        timeout: 250,
      });
    });
    await example.getByRole("button", { name: "Try again" }).click();
    await answer(async () => {
      await expect(table.getByRole("cell", { name: "Practice quiz 21", exact: true })).toHaveCount(
        1,
        { timeout: 250 },
      );
    });

    // A new order is one request, from the first page, and the order holds (numbers largest first).
    await table.getByRole("button", { name: "Score" }).click();
    await expect(table.getByRole("columnheader", { name: "Score" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await answer(async () => {
      await expect(table).not.toHaveAttribute("aria-busy", { timeout: 250 });
    });
    await expect(example.getByText("1–10 of 57 rows")).toHaveCount(1);
    const scores = await table
      .locator("tbody tr[data-row-id] td[data-align='end']:first-of-type")
      .allTextContents();
    const values = scores.map((score) => Number.parseInt(score, 10));
    expect(values).toEqual(values.toSorted((a, b) => b - a));
  });

  test("scrolls sideways in its own box on a narrow screen, holding the first column", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    for (const language of ["en", "ar"] as const) {
      await openPlayground(page, language, SLOW);
      const section = page.locator("#data-table");
      await centerInView(section.locator("figure").first());
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      const scroll = section.locator(".eulen-data-table-scroll").first();
      const held = scroll.locator("tbody td[data-sticky]:not(.eulen-data-table-select)").first();
      const before = (await box(held)).x;
      await scroll.evaluate((element) => {
        element.scrollLeft = getComputedStyle(element).direction === "rtl" ? -160 : 160;
      });
      await expect(scroll).toHaveAttribute("data-scrolled", "");
      expect(Math.round((await box(held)).x)).toBe(Math.round(before));
      await expect(scroll).toHaveAttribute("tabindex", "0");
    }
  });
});

test.describe("modal", () => {
  test("moves focus in, locks the page without shifting it, and returns focus on Escape", async ({
    page,
  }) => {
    await openPlayground(page, "en", SLOW);
    const sizes = specimen(page, "modal", "Sizes");
    await centerInView(sizes);
    const trigger = sizes.getByRole("button", { name: "Medium" });
    const heading = page.locator("#modal-title");
    const before = await box(heading);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Cell Biology" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS("transition-duration", /0\.32s/);
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    // The page keeps its place and its width: the scrollbar's room stays.
    const after = await box(heading);
    expect(Math.round(after.x)).toBe(Math.round(before.x));
    expect(Math.round(after.y)).toBe(Math.round(before.y));
    await page.mouse.wheel(0, 400);
    expect(Math.round((await box(heading)).y)).toBe(Math.round(before.y));

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("answers anywhere in the close button's 44 px target", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const sizes = specimen(page, "modal", "Sizes");
    await centerInView(sizes);
    await sizes.getByRole("button", { name: "Small" }).click();
    const close = page.getByRole("dialog").getByRole("button", { name: "Close" });
    await expect(close).toHaveCount(1);
    // Measured where the dialog comes to rest, not while it is still growing in.
    await settle(page.getByRole("dialog"));
    const drawn = await box(close);
    expect(drawn.height).toBeCloseTo(rem(2), 0);
    const centerX = drawn.x + drawn.width / 2;
    const centerY = drawn.y + drawn.height / 2;
    for (const [dx, dy] of [
      [0, -21],
      [0, 21],
      [-21, 0],
      [21, 0],
    ] as const) {
      const hit = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest("button")?.getAttribute("aria-label"),
        [centerX + dx, centerY + dy] as const,
      );
      expect(hit).toBe("Close");
    }
    await close.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("only fades when motion is reduced", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    await page.getByRole("button", { name: "Reduced", exact: true }).click();
    const sizes = specimen(page, "modal", "Sizes");
    await centerInView(sizes);
    await sizes.getByRole("button", { name: "Medium" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveCSS("transition-duration", "0.15s");
    await expect(dialog).toHaveCSS("transition-property", "opacity");
  });

  test("scrolls a long body between a header and actions that stay", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 640 });
    await openPlayground(page, "en", SLOW);
    const long = specimen(page, "modal", "Long content");
    await centerInView(long);
    await long.getByRole("button", { name: "Read the guide" }).click();
    const dialog = page.getByRole("dialog", { name: "Before your exam" });
    // Scrolling, it is a stop the keyboard can land on, named by the modal's title.
    const body = dialog.getByRole("region", { name: "Before your exam" });
    await expect(body).toHaveAttribute("data-overflow", "");
    await expect(body).toHaveAttribute("tabindex", "0");
    const done = dialog.getByRole("button", { name: "Done" });
    // Measured at rest: the modal scales up as it opens, which moves everything in it.
    await dialog.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    );
    const doneBefore = await box(done);
    await body.evaluate((element) => element.scrollTo({ top: 400, behavior: "instant" }));
    expect(Math.round((await box(done)).y)).toBe(Math.round(doneBefore.y));
    expect(doneBefore.y + doneBefore.height).toBeLessThanOrEqual(640);
  });

  test("checks the form on submit, waits in place, then closes and confirms", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const form = specimen(page, "modal", "Form");
    await centerInView(form);
    await form.getByRole("button", { name: "New study set" }).click();
    const dialog = page.getByRole("dialog", { name: "New study set" });
    const name = dialog.getByRole("textbox", { name: "Name" });
    await expect(name).toBeFocused();

    await dialog.getByRole("button", { name: "Create set" }).click();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription(/Enter a name for the set\./);
    await expect(name).toBeFocused();

    await name.fill("Enzymes");
    await expect(name).not.toHaveAttribute("aria-invalid");
    await dialog.getByRole("button", { name: "Create set" }).click();
    await expect(dialog.getByRole("button", { name: "Creating" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(dialog).toHaveCount(0, { timeout: 5000 });
    await expect(page.locator(".eulen-toast").filter({ hasText: "Created “Enzymes”" })).toHaveCount(
      1,
    );
  });

  test("confirms a deletion on an alert dialog that starts on Cancel", async ({ page }) => {
    await openPlayground(page, "en", SLOW);
    const confirm = specimen(page, "modal", "Confirmation");
    await centerInView(confirm);
    await confirm.getByRole("button", { name: "Delete set" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete “Cell Biology flashcards”?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    // A press outside does not close it.
    await page.mouse.click(8, 400);
    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: "Delete set" }).click();
    await expect(dialog.getByRole("button", { name: "Deleting" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(dialog).toHaveCount(0, { timeout: 5000 });
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Deleted “Cell Biology flashcards”" }),
    ).toHaveCount(1);
  });

  test("opens from the page when controlled, and gives focus back to what opened it", async ({
    page,
  }) => {
    await openPlayground(page, "en", SLOW);
    const controlled = specimen(page, "modal", "Controlled");
    await centerInView(controlled);
    const open = controlled.getByRole("button", { name: "Open from the page" });
    await open.click();
    await expect(page.getByRole("dialog", { name: "Cell Biology" })).toBeVisible();
    // Found by class: while the modal is open, the page behind (the example's heading too) is hidden
    // from assistive technology, so a role query would not find it.
    const status = page.locator("#modal .pg-modal-controlled .pg-hint");
    await expect(status).toHaveText("The modal is open.");
    await page.keyboard.press("Escape");
    await expect(status).toHaveText("The modal is closed.");
    await expect(open).toBeFocused();
  });

  test("rests as a sheet on the bottom edge of a phone, the width of the screen", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPlayground(page, "en", SLOW);
    const placement = specimen(page, "modal", "Placement");
    await centerInView(placement);
    await placement.getByRole("button", { name: "Bottom sheet" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveCSS("opacity", "1");
    const sheet = await box(dialog);
    expect(Math.round(sheet.x)).toBe(0);
    expect(Math.round(sheet.width)).toBe(390);
    expect(Math.round(sheet.y + sheet.height)).toBe(844);
  });
});

test("the two sections pass WCAG 2.2 AA, in both languages", async ({ page }) => {
  test.slow();
  for (const language of ["en", "ar"] as const) {
    await openPlayground(page, language, SLOW);
    for (const id of ["data-table", "modal"]) {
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

// One test per appearance: each axe pass costs about a second of fixed work on the whole playground,
// whatever it includes, and the eight passes of both appearances together ran past one test's 90 s in
// WebKit in CI (2026-12-04).
for (const appearance of ["Light", "Dark"]) {
  test(`open dialogs pass WCAG 2.2 AA, ${appearance.toLowerCase()}`, async ({ page }) => {
    test.slow();
    await openPlayground(page, "en", SLOW);
    await page.getByRole("button", { name: appearance, exact: true }).click();
    const long = specimen(page, "modal", "Long content");
    await centerInView(long);
    await long.getByRole("button", { name: "Read the guide" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    // The dialog, not the whole playground: the page beneath is inert while it is open, and the whole
    // playground is scanned in every appearance by appearance.spec.ts (as the date picker's, 1c46032).
    expect(await wcagViolations(page, [], ['[role="dialog"]'])).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const confirm = specimen(page, "modal", "Confirmation");
    await centerInView(confirm);
    await confirm.getByRole("button", { name: "Delete set" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    expect(await wcagViolations(page, [], ['[role="alertdialog"]'])).toEqual([]);
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });
}
