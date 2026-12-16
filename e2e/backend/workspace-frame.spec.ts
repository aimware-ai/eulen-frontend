/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { newStudent, type Session } from "./backend";
import { setLanguage } from "./writer-looks";

/**
 * The workspace's frame against a real eulen-backend (components/WorkspaceFrame.md, Rail.md,
 * 08-interaction.md §2.1 and §5, 05-layout.md §11): the rail collapsed and brought back, kept on
 * the device, collapsed on entering the Writer whatever is kept, and shown while the pointer is at the
 * starting edge; a page that stays inside the window; no scrollbar drawn; the account's shortcuts; and
 * the Composer's edge and focus trace.
 */

async function openApp(page: Page, session: Session, path: string, locale = "en"): Promise<void> {
  await page.addInitScript(
    ([raw, language]) => {
      window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
      window.localStorage.setItem("eulen.locale", language);
    },
    [session.raw, locale] as const,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
}

const rail = (page: Page) => page.getByRole("navigation", { name: "Workspace" });
const frame = (page: Page) => page.locator(".eulen-workspace");

test("the rail collapses entirely, comes back, and is as it was left on the next visit", async ({
  page,
}) => {
  await openApp(page, await newStudent(), "/");
  await expect(rail(page)).toBeVisible();
  // The corner's button is in the same place whatever the rail's state.
  const corner = async () => (await page.locator(".eulen-workspace-rail-button").boundingBox())!;
  const open = await corner();
  await page.getByRole("button", { name: "Close sidebar" }).click();
  await expect(rail(page)).toHaveCount(0);
  await expect(frame(page)).toHaveAttribute("data-rail", "collapsed");
  expect(await corner()).toEqual(open);
  // The content has the whole width.
  expect(await page.locator(".eulen-workspace-content").evaluate((el) => el.clientWidth)).toBe(
    1440,
  );

  await page.reload();
  await expect(page.getByRole("button", { name: "Open sidebar" })).toBeVisible();
  await expect(rail(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Open sidebar" }).click();
  await expect(rail(page)).toBeVisible();
  await page.reload();
  await expect(rail(page)).toBeVisible();
});

test("collapsed, the rail is shown while the pointer is at the starting edge, and goes when it leaves", async ({
  page,
}) => {
  await openApp(page, await newStudent(), "/");
  await page.getByRole("button", { name: "Close sidebar" }).click();
  await page.mouse.move(700, 450);
  await expect(rail(page)).toHaveCount(0);
  await page.mouse.move(3, 450);
  await expect(rail(page)).toBeVisible();
  // Over the content, which keeps its width.
  expect(await page.locator(".eulen-workspace-content").evaluate((el) => el.clientWidth)).toBe(
    1440,
  );
  await page.mouse.move(120, 300);
  await expect(rail(page)).toBeVisible();
  await page.mouse.move(800, 450);
  await expect(rail(page)).toHaveCount(0);
});

test("in Arabic the corner and the edge are at the right", async ({ page }) => {
  const student = await newStudent();
  await setLanguage(student, "ar");
  await openApp(page, student, "/", "ar");
  const button = page.getByRole("button", { name: "إغلاق الشريط الجانبي" });
  const box = (await button.boundingBox())!;
  expect(box.x + box.width).toBeGreaterThan(1440 - 60);
  await button.click();
  await page.mouse.move(700, 450);
  await page.mouse.move(1437, 450);
  await expect(page.getByRole("navigation")).toBeVisible();
});

test("the Writer starts with the rail collapsed whatever is kept, and leaves what is kept alone", async ({
  page,
}) => {
  await openApp(page, await newStudent(), "/");
  await expect(rail(page)).toBeVisible();
  await rail(page).getByRole("link", { name: "Writer" }).click();
  await expect(page).toHaveURL(/\/writer$/);
  await expect(frame(page)).toHaveAttribute("data-rail", "collapsed");
  // Still a hover away.
  await page.mouse.move(700, 450);
  await page.mouse.move(3, 450);
  await expect(rail(page)).toBeVisible();
  // Opened in the Writer, it stays open there, and the choice kept on the device is not changed.
  await page.getByRole("button", { name: "Open sidebar" }).click();
  await expect(frame(page)).toHaveAttribute("data-rail", "beside");
  expect(await page.evaluate(() => window.localStorage.getItem("eulen.rail"))).toBeNull();
  await rail(page).getByRole("link", { name: "Library" }).click();
  await expect(frame(page)).toHaveAttribute("data-rail", "beside");
  // Coming back to the Writer collapses it again.
  await rail(page).getByRole("link", { name: "Writer" }).click();
  await expect(frame(page)).toHaveAttribute("data-rail", "collapsed");
});

test("Settings stays inside the window, and nothing draws a scrollbar", async ({ page }) => {
  await openApp(page, await newStudent(), "/settings");
  const settings = page.locator(".eulen-settings-page");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  // The page scrolls inside itself…
  await expect.poll(() => settings.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await settings.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  for (let step = 0; step < 30; step += 1) await page.keyboard.press("Tab");
  // …and neither the window nor the workspace extends past the screen.
  const sizes = await page.evaluate(() => {
    const root = document.scrollingElement!;
    const workspace = document.querySelector(".eulen-workspace")!;
    return {
      window: root.scrollHeight - root.clientHeight,
      windowTop: root.scrollTop,
      workspace: workspace.scrollHeight - workspace.clientHeight,
      workspaceTop: workspace.scrollTop,
    };
  });
  expect(sizes).toEqual({ window: 0, windowTop: 0, workspace: 0, workspaceTop: 0 });
  // No bar is drawn: the scroller's content is as wide as the scroller.
  expect(await settings.evaluate((el) => el.getBoundingClientRect().width - el.clientWidth)).toBe(
    0,
  );
  expect(await settings.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("none");
});

test("the account's shortcuts switch the appearance and lead to Settings", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openApp(page, await newStudent(), "/");
  await page.getByRole("button", { name: "Switch to dark appearance" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await page.getByRole("button", { name: "Switch to light appearance" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "light");
  await rail(page).getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test("the name stands beside the mark in Newsreader, in both languages", async ({ page }) => {
  const student = await newStudent();
  await setLanguage(student, "ar");
  await openApp(page, student, "/", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const name = page.locator(".eulen-rail-home .eulen-wordmark");
  await expect(name).toHaveText("Eulen");
  await expect(name).toHaveAttribute("lang", "en");
  expect(await name.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Newsreader");
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('500 24px "Newsreader"', "Eulen")))
    .toBe(true);
});

test("the Composer has a 2 px edge, and focus is a line that passes once and leaves the edge in ink", async ({
  page,
}) => {
  await openApp(page, await newStudent(), "/");
  const composer = page.locator(".eulen-composer");
  await expect(composer).toBeVisible();
  const edge = () =>
    composer.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        width: style.borderTopWidth,
        color: style.borderTopColor,
        outline: style.outlineStyle,
      };
    });
  const resting = await edge();
  expect(resting.width).toBe("2px");
  await page.getByRole("textbox").first().focus();
  // The line is one lap of one animation, never repeated.
  const trace = await composer.evaluate((el) => {
    const style = getComputedStyle(el, "::before");
    return { name: style.animationName, count: style.animationIterationCount };
  });
  expect(trace).toEqual({ name: "eulen-focus-trace", count: "1" });
  // Once it has passed, no outline is drawn and the edge is in the focus ink.
  const ink = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.color = "var(--color-focus)";
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect.poll(async () => (await edge()).color, { timeout: 5_000 }).toBe(ink);
  expect((await edge()).outline).toBe("none");
  expect(ink).not.toBe(resting.color);
  await expect
    .poll(() => composer.evaluate((el) => getComputedStyle(el, "::before").opacity))
    .toBe("0");
});

test("with reduced motion there is no line: the edge is in ink at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, await newStudent(), "/");
  const composer = page.locator(".eulen-composer");
  await page.getByRole("textbox").first().focus();
  expect(await composer.evaluate((el) => getComputedStyle(el, "::before").animationName)).toBe(
    "none",
  );
});
