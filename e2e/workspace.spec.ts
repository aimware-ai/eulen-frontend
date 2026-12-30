/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground, switchToArabic } from "./playground";

/**
 * The Chat's workspace and its foundations in the design playground (docs/design/20-chat.md;
 * components/WorkspaceFrame.md, Rail.md, ThreadList.md, ThreadHeader.md, InlineRename.md, Sheet.md,
 * SourcePanel.md, Tooltip.md, Disclosure.md, Placeholder.md, StateMessage.md, ComposerControls.md,
 * UsageHint.md, and the additions to Composer.md, Message.md and RunStatus.md), in Chromium, Firefox
 * and WebKit. The whole playground's WCAG 2.2 AA scans in every appearance cover them too
 * (appearance.spec.ts).
 */

const SECTIONS = ["#workspace", "#thread-list", "#chat-foundations"];

test.beforeEach(async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
});

function workspace(page: Page): Locator {
  return page.locator("#workspace .eulen-workspace").first();
}

async function openFullWindow(page: Page) {
  await page
    .locator("#workspace")
    .getByRole("button", { name: "Show it over the whole window" })
    .click();
  await expect(page.locator(".pg-workspace-full")).toBeVisible();
}

test("pass WCAG 2.2 AA in English and in Arabic", async ({ page }) => {
  test.setTimeout(120_000);
  await openPlayground(page, "en", { section: "workspace" });
  expect(await wcagViolations(page, [], SECTIONS)).toEqual([]);
  await switchToArabic(page);
  expect(await wcagViolations(page, [], SECTIONS)).toEqual([]);
});

test.describe("workspace frame", () => {
  test("over a wide window: the rail beside the content, a source beside the conversation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1480, height: 900 });
    await openPlayground(page, "en", { section: "workspace" });
    await openFullWindow(page);
    const full = page.locator(".pg-workspace-full");
    await expect(full.getByRole("navigation", { name: "Workspace" })).toBeVisible();
    await expect(full.getByRole("button", { name: "Close sidebar" })).toBeVisible();
    const opener = full.getByRole("button", { name: "Open a source" });
    await opener.click();
    const panel = full.getByRole("complementary", { name: "Campbell Biology, 12th edition" });
    await expect(panel).toBeVisible();
    const heading = panel.getByRole("heading", { level: 2 });
    await expect(heading).toBeFocused();
    // The panel's divider continues the conversation's own, and the source's title begins under it.
    const foot = (selector: string) =>
      full.locator(selector).evaluate((bar) => bar.getBoundingClientRect().bottom);
    const divider = await foot(".eulen-workspace-bar");
    expect(await foot(".eulen-workspace-panel-header")).toBe(divider);
    expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(divider);
    await panel.getByRole("button", { name: "Close source" }).click();
    await expect(panel).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test("in narrow space: the rail opens as a sheet from the corner's button, and Escape returns focus to it", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "workspace" });
    const frame = workspace(page);
    // The playground's column is narrower than 64 rem: the frame takes the narrow layout.
    await expect(frame).toHaveAttribute("data-rail", "sheet");
    const button = frame.getByRole("button", { name: "Open sidebar" });
    await button.click();
    const sheet = page.getByRole("dialog", { name: "Conversations" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("navigation", { name: "Workspace" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test("mirrors in Arabic: the rail's sheet comes from the right", async ({ page }) => {
    await openPlayground(page, "ar", { section: "workspace" });
    await workspace(page).getByRole("button", { name: "فتح الشريط الجانبي" }).click();
    const sheet = page.getByRole("dialog", { name: "المحادثات" });
    await expect(sheet).toBeVisible();
    await expect
      .poll(async () => {
        const box = await sheet.boundingBox();
        const width = page.viewportSize()?.width ?? 0;
        return box ? Math.round(width - (box.x + box.width)) : -1;
      })
      .toBeLessThanOrEqual(1);
  });
});

test.describe("thread list", () => {
  test("is one tab stop moved by the arrows, renames in place and archives with Undo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1480, height: 900 });
    await openPlayground(page, "en", { section: "workspace" });
    await openFullWindow(page);
    const full = page.locator(".pg-workspace-full");
    const current = full.getByRole("link", { name: /Thermodynamics problem set 3/ });
    await current.focus();
    await page.keyboard.press("ArrowDown");
    await expect(full.getByRole("link", { name: "Untitled" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(
      full.getByRole("link", { name: "Essay outline on urban water policy" }),
    ).toBeFocused();
    // One tab stop: Tab goes from the thread to its More button, then out of the list.
    await page.keyboard.press("Tab");
    await expect(
      full.getByRole("button", { name: "More options for Essay outline on urban water policy" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator(".eulen-thread-list :focus")).toHaveCount(0);

    await full.getByRole("button", { name: "More options for Linear algebra proofs" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    const field = full.getByRole("textbox", { name: "Conversation title" });
    await expect(field).toBeFocused();
    await field.fill("Linear algebra final");
    await page.keyboard.press("Enter");
    await expect(full.getByRole("link", { name: "Linear algebra final" })).toBeFocused();

    await full.getByRole("button", { name: "More options for Linear algebra final" }).click();
    await page.getByRole("menuitem", { name: "Archive" }).click();
    await expect(full.getByRole("link", { name: "Linear algebra final" })).toHaveCount(0);
    await expect(
      full.getByRole("link", { name: "Essay outline on urban water policy" }),
    ).toBeFocused();
    await page.locator(".eulen-toast").getByRole("button", { name: "Undo" }).click();
    await expect(full.getByRole("link", { name: "Linear algebra final" })).toBeVisible();
  });
});

test.describe("composer", () => {
  test("keeps its bar on one row at every width, with the controls' words where they fit", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1480, height: 900 });
    await openPlayground(page, "en", { section: "workspace" });
    await openFullWindow(page);
    const bar = page.locator(".pg-workspace-full .eulen-composer-bar");
    const research = page
      .locator(".pg-workspace-full")
      .getByRole("button", { name: "Deep research", exact: true });
    // One row: no control starts below the first one's foot.
    const oneRow = () =>
      bar.evaluate((row) => {
        const boxes = [...row.children]
          .map((child) => child.getBoundingClientRect())
          .filter((box) => box.width > 0 && box.height > 0);
        const first = boxes[0];
        return first !== undefined && boxes.every((box) => box.top < first.bottom - 1);
      });
    await expect(research).toHaveText("Deep research");
    expect(await oneRow()).toBe(true);
    for (const width of [900, 700, 600, 520, 460]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(oneRow, { message: `one row at ${width} px` }).toBe(true);
    }
    // Room again: the words come back.
    await page.setViewportSize({ width: 1480, height: 900 });
    await expect(research).toHaveText("Deep research");
    await expect.poll(oneRow).toBe(true);
  });

  test("opens the skills list on /, keeps typing in the field, and chooses with the keys", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "composer" });
    const specimen = page
      .locator("#composer figure.pg-specimen")
      .filter({ has: page.getByRole("heading", { name: "Skills, scope and suggestions" }) });
    const field = specimen.getByRole("textbox", { name: "Message" });
    await field.click();
    await page.keyboard.type("Cite these /ie");
    const list = specimen.getByRole("listbox", { name: "Skills" });
    await expect(list).toBeVisible();
    await expect(field).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(list).toHaveCount(0);
    await expect(field).toHaveValue("Cite these ");
    await expect(specimen.getByRole("button", { name: "Remove IEEE" })).toBeVisible();
  });

  test("turns deep research on before or after the question, and asks on Send, naming the cost", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1480, height: 900 });
    await openPlayground(page, "en", { section: "workspace" });
    await openFullWindow(page);
    const frame = page.locator(".pg-workspace-full");
    const research = frame.getByRole("button", { name: "Deep research", exact: true });
    const field = frame.getByRole("textbox", { name: "Message" });
    const dialog = page.getByRole("dialog", { name: "Start deep research?" });

    // Turned on first, then the question: nothing is asked until it is sent.
    await research.click();
    await expect(research).toHaveAttribute("aria-pressed", "true");
    await expect(dialog).toHaveCount(0);
    await field.fill("How do membranes keep their gradient?");
    await frame.getByRole("button", { name: "Start deep research" }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("It uses your deep research allowance for this window.");
    await dialog.getByRole("button", { name: "Never mind" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(field).toHaveValue("How do membranes keep their gradient?");

    // The question first, then turned on (here, off and on again): Enter sends it the same way.
    await research.click();
    await expect(research).toHaveAttribute("aria-pressed", "false");
    await research.click();
    await field.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Start" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(field).toHaveValue("");
    await expect(research).toHaveAttribute("aria-pressed", "false");
  });

  test("puts Skills at the bar's end, beside Send, and Council after Deep research", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1480, height: 900 });
    await openPlayground(page, "en", { section: "workspace" });
    await openFullWindow(page);
    const bar = page.locator(".pg-workspace-full .eulen-composer-bar");
    const names = await bar
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));
    const at = (name: string) => names.indexOf(name);
    expect(at("Deep research")).toBeGreaterThan(-1);
    expect(at("Council")).toBe(at("Deep research") + 1);
    expect(at("Skills")).toBeGreaterThan(at("Council"));
    expect(at("Send")).toBeGreaterThan(at("Skills"));
  });
});

test.describe("foundations", () => {
  test("a tooltip names an icon button on keyboard focus, and Escape closes it", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "chat-foundations" });
    const button = page.locator("#chat-foundations").getByRole("button", { name: "Copy answer" });
    await button.focus();
    const tip = page.locator(".eulen-tooltip").filter({ hasText: "Copy answer" });
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);
  });

  test("a disclosure opens in place and says what pressing it does next", async ({ page }) => {
    await openPlayground(page, "en", { section: "chat-foundations" });
    const toggle = page.locator("#chat-foundations").getByRole("button", { name: "Show thinking" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    const hide = page.locator("#chat-foundations").getByRole("button", { name: "Hide thinking" });
    await expect(hide).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#chat-foundations .pg-disclosure-text")).toBeVisible();
  });

  test("a locked capability explains itself and offers See plans", async ({ page }) => {
    await openPlayground(page, "en", { section: "chat-foundations" });
    await page
      .locator("#chat-foundations")
      .getByRole("button", { name: "Deep research, not in your plan" })
      .click();
    const explanation = page.getByRole("dialog", { name: "Deep research, not in your plan" });
    await expect(explanation).toContainText(
      "Deep research isn’t part of your plan. See which plans include it.",
    );
    await expect(explanation.getByRole("button", { name: "See plans" })).toBeVisible();
  });
});
