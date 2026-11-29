import { expect, type Page, test } from "@playwright/test";

/**
 * Sound, end to end, in each browser: the real cue files, decoded by the browser's own Web Audio and
 * started through it. A small init script records every buffer the page starts (its duration
 * identifies which recording it is); nothing else is replaced.
 */

/** The recordings' durations in seconds (15-sound.md §2), which identify them once decoded. */
const DURATION = { processing: 1.073, success: 0.327, failure: 0.249 } as const;

// In-page code is passed as strings: the end-to-end project type-checks against Node, not the DOM.
const RECORD_STARTS = `
  window.eulenStarts = [];
  if (typeof AudioBufferSourceNode !== "undefined") {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.eulenStarts.push(this.buffer ? this.buffer.duration : -1);
      return start.apply(this, args);
    };
  }
`;

async function recordStarts(page: Page) {
  await page.addInitScript({ content: RECORD_STARTS });
}

function starts(page: Page) {
  return page.evaluate<number[]>("window.eulenStarts.map((seconds) => Math.round(seconds * 1000))");
}

/** Playwright's WebKit build for Windows has no Web Audio; its Linux build, which CI runs, does. */
async function skipWithoutWebAudio(page: Page) {
  await page.goto("/preview");
  const supported = await page.evaluate<boolean>('typeof AudioContext !== "undefined"');
  test.skip(
    !supported,
    "this browser build has no Web Audio; playback is verified where it exists",
  );
}

function ms(seconds: number) {
  return Math.round(seconds * 1000);
}

async function openPreview(page: Page) {
  await recordStarts(page);
  const cueRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(".wav")) cueRequests.push(request.url());
  });
  await page.goto("/preview");
  await expect(page.getByRole("heading", { name: "Design Playground" })).toBeVisible();
  return cueRequests;
}

const success = (page: Page) => page.locator('.eulen-toast[data-status="success"]');
const failure = (page: Page) => page.locator('.eulen-toast[data-status="failure"]');

test.describe("sound", () => {
  test("loads nothing before the first gesture, then decodes all three recordings", async ({
    page,
  }) => {
    await skipWithoutWebAudio(page);
    const cueRequests = await openPreview(page);
    await page.waitForTimeout(500);
    expect(cueRequests).toHaveLength(0);

    await page.getByRole("button", { name: "Copy a link" }).click();
    await expect.poll(() => cueRequests.length).toBe(3);

    // Each file decodes in this browser's Web Audio to the recording's full length.
    const durations = await page.evaluate<number[]>(`
      (async () => {
        const context = new OfflineAudioContext(1, 1, 48000);
        return Promise.all(${JSON.stringify(cueRequests)}.map(async (url) => {
          const bytes = await (await fetch(url)).arrayBuffer();
          return (await context.decodeAudioData(bytes)).duration;
        }));
      })()
    `);
    expect(durations.map(ms).toSorted((a, b) => a - b)).toEqual(
      [DURATION.failure, DURATION.success, DURATION.processing].map(ms),
    );
  });

  test("plays the success recording once when an export finishes", async ({ page }) => {
    await skipWithoutWebAudio(page);
    await openPreview(page);
    await page.getByRole("button", { name: "Export a summary" }).click();
    await expect(success(page)).toHaveCount(1, { timeout: 5000 });
    await expect.poll(() => starts(page)).toEqual([ms(DURATION.success)]);
    await page.waitForTimeout(500);
    expect(await starts(page)).toEqual([ms(DURATION.success)]);
  });

  test("plays the failure recording each time an export attempt fails", async ({ page }) => {
    await skipWithoutWebAudio(page);
    await openPreview(page);
    const failingExport = page.getByRole("button", { name: "Export that fails" });
    await failingExport.click();
    await expect(failure(page)).toHaveCount(1, { timeout: 5000 });
    await expect.poll(() => starts(page)).toEqual([ms(DURATION.failure)]);

    // A second attempt (pending again) that fails again is a new outcome the student waited for.
    await page.waitForTimeout(2200);
    await failingExport.click();
    await expect
      .poll(() => starts(page), { timeout: 5000 })
      .toEqual([ms(DURATION.failure), ms(DURATION.failure)]);
  });

  test("stays silent for outcomes the budget keeps quiet", async ({ page }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Copy a link" }).click();
    await page.getByRole("button", { name: "Save notes" }).click();
    await expect(page.locator(".eulen-toast", { hasText: "Notes saved" })).toHaveCount(1, {
      timeout: 5000,
    });
    await page.waitForTimeout(300);
    expect(await starts(page)).toEqual([]);
  });

  test("plays nothing once sounds are turned off, and remembers it on this device", async ({
    page,
  }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Off", exact: true }).click();
    await page.getByRole("button", { name: "Export a summary" }).click();
    await expect(success(page)).toHaveCount(1, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await starts(page)).toEqual([]);

    await page.reload();
    await expect(page.getByRole("button", { name: "Off", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("stays silent while the tab is hidden", async ({ page }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Export a summary" }).click();
    // Playwright cannot hide a tab, so the page is told it is hidden the way the browser would.
    await page.evaluate(`
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    `);
    await expect(success(page)).toHaveCount(1, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await starts(page)).toEqual([]);
  });

  test("raises no page error in any state, with or without Web Audio", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await openPreview(page);
    await page.getByRole("button", { name: "Export a summary" }).click();
    await page.getByRole("button", { name: "Export that fails" }).click();
    await expect(failure(page)).toHaveCount(1, { timeout: 5000 });
    await page.getByRole("button", { name: "Off", exact: true }).click();
    await page.getByRole("button", { name: "On", exact: true }).click();
    await page.keyboard.press("F6");
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
});
