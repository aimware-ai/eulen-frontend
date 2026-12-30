/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground, switchToArabic } from "./playground";
import { settle } from "./settle";

/**
 * The chat's components in the design playground (docs/design/components/Composer.md, Attachment.md,
 * Message.md, MessageList.md, Source.md, RunStatus.md, Banner.md), in Chromium, Firefox and WebKit.
 * The whole playground's WCAG 2.2 AA scans in every appearance cover them too (appearance.spec.ts).
 */

const SECTIONS = [
  "#composer",
  "#attachment",
  "#message",
  "#message-list",
  "#source",
  "#run-status",
  "#banner",
];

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

/** The toast stack's text, where the playground reports what a control did. */
const toastWith = (page: Page, text: string | RegExp) =>
  page.locator(".eulen-toast").filter({ hasText: text });

test.beforeEach(async ({ page, browserName }) => {
  await guardFirefoxAriaReflection(page, browserName);
});

test("pass WCAG 2.2 AA in English and in Arabic", async ({ page }) => {
  // Seven sections, scanned twice in each language.
  test.setTimeout(120_000);
  await openPlayground(page, "en", { section: "composer" });
  expect(await wcagViolations(page, [], SECTIONS)).toEqual([]);
  await switchToArabic(page);
  expect(await wcagViolations(page, [], SECTIONS)).toEqual([]);
});

test.describe("composer", () => {
  test("sends with Enter, keeps Shift+Enter for a new line, and grows then scrolls", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "composer" });
    const writing = specimen(page, "composer", "Writing and sending");
    await centerInView(writing);
    const field = writing.getByRole("textbox", { name: "Message" });
    const before = await box(field);
    await field.click();
    await page.keyboard.type("Osmosis");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("and diffusion");
    await expect(field).toHaveValue("Osmosis\nand diffusion");
    expect((await box(field)).height).toBeGreaterThan(before.height);
    // Ten lines at most, then it scrolls.
    for (let line = 0; line < 14; line += 1) await page.keyboard.press("Shift+Enter");
    await expect(field).toHaveCSS("overflow-y", "auto");

    await page.keyboard.press("Enter");
    await expect(toastWith(page, "Sent: Osmosis")).toHaveCount(1);
    await expect(field).toHaveValue("");
  });

  test("never sends with the Enter an input method is still composing with", async ({ page }) => {
    await openPlayground(page, "en", { section: "composer" });
    const writing = specimen(page, "composer", "Writing and sending");
    await centerInView(writing);
    const field = writing.getByRole("textbox", { name: "Message" });
    await field.fill("مرحبا");
    // An IME's Enter: composing, and Safari's 229 after the composition ends.
    await field.evaluate((element) => {
      element.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }),
      );
      element.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true }),
      );
    });
    await expect(field).toHaveValue("مرحبا");
    await expect(toastWith(page, "Sent:")).toHaveCount(0);
  });

  test("offers Stop while an answer runs, and the send mode by keyboard", async ({ page }) => {
    await openPlayground(page, "en", { section: "composer" });
    const running = specimen(page, "composer", "While an answer runs");
    await centerInView(running);
    await expect(running.getByRole("button", { name: "Send", exact: true })).toHaveCount(0);
    const field = running.getByRole("textbox", { name: "Message" });
    await field.fill("Then explain active transport");
    await expect(running.getByRole("button", { name: "Send", exact: true })).toHaveAttribute(
      "data-variant",
      "primary",
    );
    const mode = running.getByRole("button", { name: "When to send: After this answer" });
    await mode.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(
      running.getByRole("button", { name: "When to send: Now, stopping this answer" }),
    ).toBeVisible();
    await field.press("Enter");
    await expect(toastWith(page, "It runs now")).toHaveCount(1);

    await running.getByRole("button", { name: "Stop answering" }).click();
    await expect(running.getByRole("button", { name: "Start another answer" })).toBeVisible();
  });

  test("keeps the draft when blocked or offline, and says why", async ({ page }) => {
    await openPlayground(page, "en", { section: "composer" });
    const states = specimen(page, "composer", "Scope, blocked and offline");
    await centerInView(states);
    const [, blocked, offline] = await states.getByRole("textbox", { name: "Message" }).all();
    if (!blocked || !offline) throw new Error("three composers expected");
    await expect(blocked).toHaveAccessibleDescription(/Confirm your email/);
    await blocked.press("Enter");
    await expect(blocked).toHaveValue("How is osmosis different from diffusion?");
    await expect(offline).toHaveAccessibleDescription(/You’re offline/);
    await states.getByRole("button", { name: "Remove Lecture 7 — membranes.pdf" }).click();
    await expect(states.getByRole("group", { name: "Answer only from" })).toHaveCount(0);
  });

  test("mirrors in Arabic: Send at the inline end, each line in its own direction", async ({
    page,
  }) => {
    await openPlayground(page, "ar", { section: "composer" });
    const writing = page.locator("#composer .eulen-composer").first();
    await centerInView(writing);
    const field = writing.getByRole("textbox", { name: "الرسالة" });
    await expect(field).toHaveAttribute("dir", "auto");
    const send = await box(writing.getByRole("button", { name: "إرسال" }));
    const attach = await box(writing.getByRole("button", { name: "إرفاق ملفات" }));
    // Right to left: attach at the start (right), send at the end (left).
    expect(send.x).toBeLessThan(attach.x);
  });
});

test.describe("attachments", () => {
  test("upload in place, from waiting to ready, and announce it once", async ({ page }) => {
    await openPlayground(page, "en", { section: "composer" });
    const writing = specimen(page, "composer", "Writing and sending");
    await centerInView(writing);
    await writing.locator('input[type="file"]').setInputFiles({
      name: "Lecture notes on membrane transport.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7"),
    });
    const chip = writing.locator(".eulen-attachment");
    // Every step the chip passes through, recorded as it changes, however fast the browser is.
    await chip.evaluate((element) => {
      const steps = [element.getAttribute("data-step") ?? ""];
      const progress: string[] = [];
      new MutationObserver(() => {
        const step = element.getAttribute("data-step") ?? "";
        if (steps.at(-1) !== step) steps.push(step);
        const bar = element.querySelector("progress");
        if (bar) progress.push(bar.getAttribute("value") ?? "");
        element.dataset["seen"] = `${steps.join(" ")}|${progress.join(" ")}`;
        // Only the step and the share are watched, so writing what was seen is not itself a change.
      }).observe(element, {
        attributeFilter: ["data-step", "value"],
        subtree: true,
        childList: true,
      });
    });
    await expect(chip).toHaveAttribute("data-step", "ready", { timeout: 8_000 });
    const [steps = "", shares = ""] = ((await chip.getAttribute("data-seen")) ?? "").split("|");
    expect(steps).toMatch(/^(pending )?uploading processing ready$/);
    expect(shares).toContain("100");
    // The files' own announcement, beside the composer's status for its reasons (Composer.md).
    await expect(writing.locator(".eulen-attachment-list").getByRole("status")).toHaveText(
      "Lecture notes on membrane transport.pdf is ready.",
    );
    // The extension stays whole however short the name is cut.
    await expect(chip.locator(".eulen-attachment-extension")).toHaveText(".pdf");
  });

  test("fail with the caller's words and a retry, and give focus back to the field when removed", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "composer" });
    const writing = specimen(page, "composer", "Writing and sending");
    await centerInView(writing);
    await writing.locator('input[type="file"]').setInputFiles({
      name: "fail.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7"),
    });
    const chip = writing.locator(".eulen-attachment");
    await expect(chip).toHaveAttribute("data-step", "failed", { timeout: 6_000 });
    await expect(chip).toContainText("This file couldn’t be read.");
    await chip.getByRole("button", { name: "Try fail.pdf again" }).click();
    await expect(chip).toHaveAttribute("data-step", "ready", { timeout: 6_000 });
    await chip.getByRole("button", { name: /^Remove / }).click();
    await expect(writing.getByRole("textbox", { name: "Message" })).toBeFocused();
  });
});

test.describe("messages", () => {
  test("morph the status line, stream the answer, then offer its actions and sources", async ({
    page,
  }) => {
    // The recorded answer streams at the measured rate, about 13 s, and a CI runner can be slower.
    test.slow();
    await openPlayground(page, "en", { section: "message" });
    const exchange = specimen(page, "message", "An exchange");
    await centerInView(exchange);
    await exchange.getByRole("button", { name: "Replay" }).click();
    const status = exchange.locator(".eulen-turn-status");
    await expect(status).toHaveText(/^Searching your sources/);
    await expect(status).toHaveText(/^Reading the passages/);
    await expect(exchange.getByRole("button", { name: "Copy answer" })).toHaveCount(0);
    await expect(status).toHaveText(/^Writing the answer/);
    await expect(exchange.getByRole("button", { name: "Copy answer" })).toBeVisible({
      timeout: 45_000,
    });
    await expect(status).toHaveCount(0);
    await expect(exchange.getByRole("region", { name: "Sources" })).toBeVisible();
  });

  test("mirror the version arrows in Arabic and count in its digits", async ({ page }) => {
    await openPlayground(page, "ar", { section: "message" });
    const branch = page.getByRole("group", { name: "النسخة ٢ من ٢" });
    await centerInView(branch);
    await expect(branch).toContainText("٢ / ٢");
    await expect(branch.locator(".eulen-branch-step svg").first()).toHaveCSS("scale", "-1 1");
  });
});

test.describe("message list", () => {
  test("opens at the latest, loads earlier messages without moving the reader, and jumps back", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "message-list" });
    const list = page.getByTestId("message-list");
    await centerInView(list);
    const scroller = list.getByRole("feed", { name: "Conversation" });
    // Read after two frames, once the frame's resize observations (which keep the end in view) ran.
    const fromEnd = () =>
      scroller.evaluate(
        (element) =>
          new Promise<number>((resolve) => {
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                resolve(element.scrollHeight - element.clientHeight - element.scrollTop),
              ),
            );
          }),
      );
    await expect.poll(fromEnd).toBeLessThan(9);

    // The reader scrolls up to the top: earlier messages load, and the message being read stays put.
    await list.hover();
    const loading = list.locator(".eulen-message-list-older");
    // Wheel up until the top is near; each browser scrolls a wheel step its own way.
    await expect(async () => {
      await page.mouse.wheel(0, -4_000);
      await expect(loading).toHaveText("Loading earlier messages…", { timeout: 500 });
    }).toPass({ timeout: 15_000 });
    await settle(scroller);
    // Far from the latest message, the feed still has its one tab stop, drawn.
    await expect(scroller.locator('article[tabindex="0"]')).toHaveCount(1);
    const reading = list.getByText("Question 51:", { exact: false });
    const before = await box(reading);
    await expect(loading).toHaveCount(0);
    await settle(scroller);
    const after = await box(reading);
    expect(Math.abs(after.y - before.y)).toBeLessThan(4);
    await expect(list.getByText("Question 50:", { exact: false })).toHaveCount(1);

    const jump = list.getByRole("button", { name: "Jump to latest" });
    await expect(jump).toBeVisible();
    await jump.click();
    await expect.poll(fromEnd).toBeLessThan(9);
    await expect(jump).toHaveCount(0);
    await expect(scroller.getByRole("article").last()).toBeFocused();
    // Page Up moves to the message before.
    await page.keyboard.press("PageUp");
    await expect(scroller.locator("article:focus")).toHaveAttribute("aria-label", "Your message");
  });

  test("follows a streaming answer at the end, and lets a reader who scrolled up stay", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "message-list" });
    const list = page.getByTestId("message-list");
    await centerInView(list);
    const scroller = list.getByRole("feed", { name: "Conversation" });
    await page.getByRole("button", { name: "Ask a new question" }).click();
    // While it streams, the end stays in view each time the answer grows. It is read in the frame the
    // answer grows, after the list has answered it: an observer made after the list's is called after it.
    await expect(scroller.locator("article").last()).toHaveAttribute("aria-label", "Answer");
    await scroller.evaluate((element) => {
      const seen: number[] = [];
      const articles = element.querySelectorAll("article");
      const target = articles[articles.length - 1];
      if (!target) return;
      new ResizeObserver(() => {
        seen.push(element.scrollHeight - element.clientHeight - element.scrollTop);
        element.dataset["followDistances"] = seen.join(" ");
      }).observe(target);
    });
    await page.waitForTimeout(1_500);
    const distances =
      (await scroller.getAttribute("data-follow-distances"))?.split(" ").map(Number) ?? [];
    expect(distances.length).toBeGreaterThan(3);
    expect(Math.max(...distances)).toBeLessThan(2);

    // Scrolled up, the reader stays where they are as the answer grows.
    await list.hover();
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(200);
    const held = await scroller.evaluate((element) => element.scrollTop);
    await page.waitForTimeout(600);
    expect(Math.abs((await scroller.evaluate((element) => element.scrollTop)) - held)).toBeLessThan(
      2,
    );
    await expect(list.getByRole("status").last()).toHaveText("Answer ready", { timeout: 20_000 });
  });
});

test.describe("deep research and council", () => {
  test("lap once at the start, and hold still between laps", async ({ page }) => {
    await openPlayground(page, "en", { section: "run-status" });
    const research = specimen(page, "run-status", "Deep research");
    await centerInView(research);
    await research.getByRole("button", { name: "Start" }).click();
    const card = research.locator(".eulen-run");
    await expect(card).toHaveAttribute("data-status", "working");
    await expect(card.locator(".eulen-run-light")).toHaveCount(1);
    // About 3 s, then the still edge alone.
    await expect(card.locator(".eulen-run-light")).toHaveCount(0, { timeout: 4_000 });
    await expect(card).toHaveCSS("border-top-color", /.+/);
    // A round inside 15 s of the last lap: words only.
    await research.getByRole("button", { name: "Finish a round" }).click();
    await expect(card.getByRole("status")).toHaveText(/^1 round done/);
    await expect(card.locator(".eulen-run-light")).toHaveCount(0);
  });

  test("draw no light when motion is reduced, and still report progress", async ({ page }) => {
    await openPlayground(page, "en", { section: "run-status" });
    await page.getByRole("button", { name: "Reduced" }).click();
    const research = specimen(page, "run-status", "Deep research");
    await centerInView(research);
    await research.getByRole("button", { name: "Start" }).click();
    const card = research.locator(".eulen-run");
    await expect(card).toHaveAttribute("data-status", "working");
    await page.waitForTimeout(200);
    await expect(card.locator(".eulen-run-light")).toHaveCount(0);
    await research.getByRole("button", { name: "Cancel" }).click();
    await expect(card.getByRole("status")).toHaveText(/^Stopped before the first round/, {
      timeout: 3_000,
    });
  });

  test("tells a member watching Council that it works, then that it finished, in Arabic", async ({
    page,
  }) => {
    await openPlayground(page, "ar", { section: "run-status" });
    const council = specimen(page, "run-status", "المجلس");
    await centerInView(council);
    await council.getByRole("button", { name: "ابدأ" }).click();
    await expect(council.locator(".eulen-run-status")).toContainText("يوازن المجلس السؤال");
    // The backend tells members no step: none is claimed.
    await expect(council.locator(".eulen-run-step")).toHaveCount(0);
    await council.getByRole("button", { name: "أنهِ" }).click();
    await expect(council.locator(".eulen-run-status")).toContainText("اكتمل");
  });
});

test("sources open their passage, and banners state limits in words and icons", async ({
  page,
}) => {
  await openPlayground(page, "en", { section: "source" });
  const listing = specimen(page, "source", "Source list");
  await centerInView(listing);
  const source = listing.getByRole("button", {
    name: "Chilling Injury of Grapefruit and its Control",
  });
  // Closed until it is asked for; closed again from its foot, which gives focus back to its line.
  const line = listing.getByRole("button", { name: "2 sources" });
  await expect(source).toHaveCount(0);
  await line.click();
  await expect(source).toHaveCount(2);
  // The foot is the list's last row: the one highlight goes on to it from the last source.
  const hide = listing.getByRole("button", { name: "Hide sources" });
  const highlight = listing.locator(".eulen-highlight");
  await listing.getByRole("listitem").last().hover();
  await expect(highlight).toHaveAttribute("data-visible");
  await hide.hover();
  await expect(highlight).toHaveAttribute("data-visible");
  await expect
    .poll(async () => {
      const [lit, row] = [await box(highlight), await box(hide)];
      return Math.max(Math.abs(lit.y - row.y), Math.abs(lit.height - row.height));
    })
    .toBeLessThan(1);
  await hide.click();
  await expect(source).toHaveCount(0);
  await expect(line).toBeFocused();
  await line.click();
  await source.first().click();
  await expect(toastWith(page, "Opened")).toHaveCount(1);
  const banners = page.locator("#banner .eulen-banner");
  await centerInView(banners.first());
  await expect(banners.first()).toHaveAttribute("role", "status");
  await expect(banners.nth(1)).toHaveAttribute("role", "alert");
});
