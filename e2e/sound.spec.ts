import { expect, type Page, test } from "@playwright/test";
import { playgroundShown } from "./playground";

/**
 * Sound, end to end, in each browser: Cuelume synthesizing Eulen's cues through the browser's own Web
 * Audio. A small init script counts every oscillator and buffer the page starts; nothing else is
 * replaced.
 */

// In-page code is passed as strings: the end-to-end project type-checks against Node, not the DOM.
const COUNT_STARTS = `
  window.eulenStarts = 0;
  for (const Node of [globalThis.OscillatorNode, globalThis.AudioBufferSourceNode]) {
    if (!Node) continue;
    const start = Node.prototype.start;
    Node.prototype.start = function (...args) {
      window.eulenStarts += 1;
      return start.apply(this, args);
    };
  }
`;

/**
 * Whether this machine can start audio after a gesture: a CI runner with no sound device leaves
 * Firefox's audio context suspended, and Cuelume then drops cues rather than play them late (15 §5).
 */
const CAN_START_AUDIO = `(async () => {
  const context = new AudioContext();
  await Promise.race([context.resume(), new Promise((done) => setTimeout(done, 1000))]);
  const running = context.state === "running";
  await context.close();
  return running;
})()`;

function starts(page: Page) {
  return page.evaluate<number>("window.eulenStarts");
}

async function openPlayground(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript({ content: COUNT_STARTS });
  await page.goto("/preview");
  await playgroundShown(page);
  const supported = await page.evaluate<boolean>('typeof AudioContext !== "undefined"');
  return { errors, supported };
}

test.describe("sound", () => {
  test("plays nothing on load, then sounds a press and an outcome", async ({ page }) => {
    const { errors, supported } = await openPlayground(page);
    // Playwright's WebKit build for Windows has no Web Audio; its Linux build, which CI runs, does.
    test.skip(!supported, "this browser build has no Web Audio");
    expect(await starts(page)).toBe(0);

    await page.getByRole("button", { name: "Copy a link" }).click();
    const audible = await page.evaluate<boolean>(CAN_START_AUDIO);
    test.skip(!audible, "this machine cannot start audio (no sound device)");
    await expect.poll(() => starts(page)).toBeGreaterThan(0);

    const afterPress = await starts(page);
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Export a summary" }).click();
    await expect(page.locator('.eulen-toast[data-status="success"]')).toHaveCount(1, {
      timeout: 5000,
    });
    await expect.poll(() => starts(page)).toBeGreaterThan(afterPress);
    expect(errors).toEqual([]);
  });

  test("stays silent while Sounds is off, and remembers it", async ({ page }) => {
    const { errors, supported } = await openPlayground(page);
    test.skip(!supported, "this browser build has no Web Audio");
    await page.getByRole("button", { name: "Off", exact: true }).click();
    await page.waitForTimeout(300);
    const before = await starts(page);
    await page.getByRole("button", { name: "Copy a link" }).click();
    await page.getByRole("button", { name: "Export that fails" }).click();
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toHaveCount(1, {
      timeout: 5000,
    });
    expect(await starts(page)).toBe(before);

    await page.reload();
    // The playground takes its time to appear again (playground.ts), as on its first load.
    await playgroundShown(page);
    await expect(page.getByRole("button", { name: "Off", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(errors).toEqual([]);
  });
});
