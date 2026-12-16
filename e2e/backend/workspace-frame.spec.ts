/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { newStudent, type Session } from "./backend";
import { setLanguage } from "./writer-looks";

/**
 * The workspace's frame against a real eulen-backend (components/WorkspaceFrame.md, Rail.md,
 * 08-interaction.md §2.1 and §5, 05-layout.md §11): the rail collapsed and brought back by one motion,
 * kept on the device, collapsed on entering the Writer whatever is kept, and shown while the pointer is
 * at the starting edge; a page that stays inside the window with no scrollbar drawn; the account's
 * shortcuts and the name beside the mark; and the Composer's edge and focus trace. What needs no
 * backend (the frame's states one by one, the pieces' names) is held by the unit tests.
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
const contentWidth = (page: Page) =>
  page.locator(".eulen-workspace-content").evaluate((el) => el.clientWidth);

test("the rail: collapsed and back by one motion, kept on the device, shown at the edge, and collapsed in the Writer", async ({
  page,
}) => {
  await openApp(page, await newStudent(), "/");
  await expect(rail(page)).toBeVisible();
  const column = page.locator(".eulen-workspace-rail");
  // Drawn with the page, it is simply there; its motion is the same in both directions.
  await expect(column).not.toHaveAttribute("data-arriving");
  const motion = await column.evaluate((el) => {
    const style = getComputedStyle(el);
    return { properties: style.transitionProperty, durations: style.transitionDuration };
  });
  expect(motion.properties).toBe("inline-size, opacity, translate");
  expect(new Set(motion.durations.split(", ")).size).toBe(1);

  // Collapsed: it leaves by that motion and is then gone, and the corner's button has not moved.
  const corner = async () => (await page.locator(".eulen-workspace-rail-button").boundingBox())!;
  const before = await corner();
  await page.getByRole("button", { name: "Close sidebar" }).click();
  await expect(rail(page)).toHaveCount(0);
  await expect(frame(page)).toHaveAttribute("data-rail", "collapsed");
  expect(await corner()).toEqual(before);
  expect(await contentWidth(page)).toBe(1440);

  // The pointer at the starting edge shows it over the content; it goes when the pointer leaves.
  await page.mouse.move(700, 450);
  await page.mouse.move(3, 450);
  await expect(rail(page)).toBeVisible();
  await expect(column).toHaveAttribute("data-arriving");
  expect(await contentWidth(page)).toBe(1440);
  await page.mouse.move(800, 450);
  await expect(rail(page)).toHaveCount(0);

  // Kept for the next visit, either way.
  await page.reload();
  await expect(page.getByRole("button", { name: "Open sidebar" })).toBeVisible();
  await expect(rail(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Open sidebar" }).click();
  await expect(rail(page)).toBeVisible();

  // The Writer starts collapsed whatever is kept; opened there, it stays open there, and what is kept
  // is left alone; coming back collapses it again.
  await rail(page).getByRole("link", { name: "Writer" }).click();
  await expect(page).toHaveURL(/\/writer$/);
  await expect(frame(page)).toHaveAttribute("data-rail", "collapsed");
  await page.getByRole("button", { name: "Open sidebar" }).click();
  await expect(frame(page)).toHaveAttribute("data-rail", "beside");
  expect(await page.evaluate(() => window.localStorage.getItem("eulen.rail"))).toBeNull();
  await rail(page).getByRole("link", { name: "Library" }).click();
  await expect(frame(page)).toHaveAttribute("data-rail", "beside");
  await rail(page).getByRole("link", { name: "Writer" }).click();
  await expect(frame(page)).toHaveAttribute("data-rail", "collapsed");
});

test("in Arabic the corner and the edge are at the right, and the name stays in Latin letters in Newsreader", async ({
  page,
}) => {
  const student = await newStudent();
  await setLanguage(student, "ar");
  await openApp(page, student, "/", "ar");
  const name = page.locator(".eulen-rail-home .eulen-wordmark");
  await expect(name).toHaveText("Eulen");
  expect(await name.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Newsreader");
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('500 24px "Newsreader"', "Eulen")))
    .toBe(true);

  const button = page.getByRole("button", { name: "إغلاق الشريط الجانبي" });
  const box = (await button.boundingBox())!;
  expect(box.x + box.width).toBeGreaterThan(1440 - 60);
  await button.click();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await page.mouse.move(700, 450);
  await page.mouse.move(1437, 450);
  await expect(page.getByRole("navigation")).toBeVisible();
});

test("Settings stays inside the window with no scrollbar drawn, and the account's shortcuts work", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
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

  // The appearance, a press away and kept; Settings, a press away.
  await page.getByRole("button", { name: "Switch to dark appearance" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await rail(page).getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test("the Composer: a 2 px edge, in ink for as long as it has focus, with a line that passes once and fades away", async ({
  page,
}) => {
  await openApp(page, await newStudent(), "/");
  const composer = page.locator(".eulen-composer");
  const field = page.getByRole("textbox").first();
  await expect(composer).toBeVisible();
  const edge = () =>
    composer.evaluate((el) => {
      const style = getComputedStyle(el);
      return { width: style.borderTopWidth, color: style.borderTopColor };
    });
  const line = () =>
    composer.evaluate((el) => {
      const style = getComputedStyle(el, "::before");
      return {
        name: style.animationName,
        count: style.animationIterationCount,
        opacity: Number(style.opacity),
      };
    });
  const ink = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.color = "var(--color-focus)";
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  const resting = await edge();
  expect(resting.width).toBe("2px");
  expect(resting.color).not.toBe(ink);

  await field.focus();
  // The edge is in ink before the line has finished, and stays so.
  await expect.poll(async () => (await edge()).color).toBe(ink);
  const during = await line();
  expect({ name: during.name, count: during.count }).toEqual({
    name: "eulen-focus-trace",
    count: "1",
  });
  // The line thins away gradually: whole by a seventh of the lap, it then fades for the lap's greater
  // part to nothing at its very end, never cut off; and afterwards it is gone, the ink edge still there.
  const lap = await composer.evaluate((el) => {
    const animation = el
      .getAnimations({ subtree: true })
      .find(
        (each) => each.effect instanceof KeyframeEffect && each.effect.pseudoElement === "::before",
      );
    const effect = animation?.effect;
    if (!(effect instanceof KeyframeEffect)) return null;
    return {
      duration: effect.getTiming().duration,
      opacity: effect
        .getKeyframes()
        .filter((step) => step["opacity"] !== undefined)
        // Rounded: engines report the same steps at different precisions.
        .map((step) => [
          Math.round(step.computedOffset * 100) / 100,
          Math.round(Number(step["opacity"]) * 100) / 100,
        ]),
    };
  });
  expect(lap?.duration).toBe(1400);
  expect(lap?.opacity).toEqual([
    [0, 0],
    [0.14, 1],
    [0.4, 1],
    [1, 0],
  ]);
  await expect.poll(async () => (await line()).opacity).toBe(0);
  expect((await edge()).color).toBe(ink);

  // With reduced motion there is no line, only the ink edge.
  await field.blur();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await field.focus();
  expect((await line()).name).toBe("none");
  await expect.poll(async () => (await edge()).color).toBe(ink);
});
