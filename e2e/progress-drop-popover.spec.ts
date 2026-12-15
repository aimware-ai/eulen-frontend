/// <reference lib="dom" />
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground } from "./playground";
import { settle } from "./settle";

/**
 * The Progress Bar, the Drop Zone and the Popover in the design playground
 * (docs/design/components/ProgressBar.md, DropZone.md, Popover.md), in Chromium, Firefox and WebKit.
 * The whole playground's WCAG 2.2 AA scans, in every appearance and both languages, cover their
 * sections at rest too (appearance.spec.ts).
 */

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts).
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

// ---------- Progress Bar ----------

test.describe("progress bar", () => {
  test("says only what is known: nothing before the size, the floored share, then how it ended", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "progress-bar", timeout: 15_000 });
    const states = specimen(page, "progress-bar", "States");
    await centerInView(states);
    const bars = states.getByRole("progressbar");
    await expect(bars).toHaveCount(4);

    // Not yet known: no value at all, so nothing is claimed.
    const pending = bars.nth(0);
    await expect(pending).toHaveAccessibleName("Getting your file");
    await expect(pending).not.toHaveAttribute("aria-valuenow");
    await expect(pending).not.toHaveAttribute("aria-valuetext");

    const working = bars.nth(1);
    await expect(working).toHaveAttribute("aria-valuenow", "0.42");
    await expect(working).toHaveAttribute("aria-valuetext", "42%");

    const done = bars.nth(2);
    await expect(done).toHaveAccessibleName("Exported your flashcards");
    await expect(done).toHaveAttribute("aria-valuetext", "100%");

    // Stopped: held where it stopped, with the reason as its description.
    const stopped = bars.nth(3);
    await expect(stopped).toHaveAttribute("aria-valuenow", "0.58");
    // Floored from the true share: 0.58 × 100 is 57.99999999999999 in binary, yet it reads 58%.
    await expect(stopped).toHaveAttribute("aria-valuetext", "58%");
    await expect(stopped).toHaveAccessibleDescription(
      "The connection was lost. Check it, then try again.",
    );
  });

  test("an upload runs from unknown to its share, and announces only that it finished", async ({
    page,
  }) => {
    // The page's clock is held, so the simulated upload's steps come only when the test moves it: the
    // size-unknown moment (0.9 s) cannot pass before it is read on a slow runner. It is held 5 s ahead,
    // so the jump is never into the past however long the read before it takes.
    await page.clock.install();
    await openPlayground(page, "en", { section: "progress-bar", timeout: 15_000 });
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5_000);
    const live = specimen(page, "progress-bar", "Watch it run");
    await centerInView(live);
    // Dispatched: a click's stability check waits for animation frames, which the held clock stops.
    await live
      .getByRole("button", { name: "Upload lecture-notes.pdf", exact: true })
      .dispatchEvent("click");

    const bar = live.getByRole("progressbar");
    await expect(bar).toHaveAccessibleName("Uploading lecture-notes.pdf");
    await expect(bar).not.toHaveAttribute("aria-valuenow");
    await expect(live.locator(".eulen-progress")).toHaveAttribute("data-status", "pending"); // The bar took the pressed button's place: focus moved to its Cancel, not to the page.
    await expect(live.getByRole("button", { name: "Cancel" })).toBeFocused();

    // Then each report, in the words the caller gave: how much of the file has gone.
    await page.clock.runFor(1_000);
    await expect(bar).toHaveAttribute("aria-valuetext", "444 kB of 7.4 MB");
    await expect(live.locator(".eulen-progress")).toHaveAttribute("data-status", "working");
    await expect(live.locator(".eulen-progress output")).toHaveText("");

    await page.clock.runFor(4_000);
    await expect(bar).toHaveAccessibleName("Uploaded lecture-notes.pdf");
    await expect(bar).toHaveAttribute("aria-valuenow", "7400000");
    await expect(live.locator(".eulen-progress output")).toHaveText("Uploaded lecture-notes.pdf");
    await expect(live.locator(".eulen-progress")).toHaveAttribute("data-status", "success");
  });

  test("a lost connection stops the ink where it was, says why at once, and Try again restarts it", async ({
    page,
  }) => {
    await page.clock.install();
    await openPlayground(page, "en", { section: "progress-bar", timeout: 15_000 });
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5_000);
    const live = specimen(page, "progress-bar", "Watch it run");
    await centerInView(live);
    await live
      .getByRole("button", { name: "Upload that fails", exact: true })
      .dispatchEvent("click");

    const alert = live.getByRole("alert");
    await expect(alert).toHaveText("");
    await page.clock.runFor(3_000);
    await expect(alert).toHaveText(
      "Couldn’t upload lecture-notes.pdf. The connection was lost. Check it, then try again.",
    );
    const bar = live.getByRole("progressbar");
    const now = Number(await bar.getAttribute("aria-valuenow"));
    expect(now / 7_400_000).toBeCloseTo(0.58, 3);

    await live.getByRole("button", { name: "Try again" }).dispatchEvent("click");
    await expect(bar).toHaveAccessibleName("Uploading lecture-notes.pdf");
    await expect(alert).toHaveText("");
    await expect(live.locator(".eulen-progress output")).toHaveText("Uploading lecture-notes.pdf");
  });

  test("in Arabic the share is in the interface's digits and the ink fills from the right", async ({
    page,
  }) => {
    // Switching to Arabic redraws the whole playground, which costs a second load.
    test.slow();
    await openPlayground(page, "ar", { section: "progress-bar", timeout: 15_000 });
    const states = specimen(page, "progress-bar", "الحالات");
    await centerInView(states);
    const working = states.locator(".eulen-progress").nth(1);
    await expect(working.getByRole("progressbar")).toHaveAttribute("aria-valuetext", /٤٢٪/);
    await settle(working);
    const inked = await working.evaluate((element) => {
      const track = element.querySelector(".eulen-progress-track")!.getBoundingClientRect();
      const fill = element.querySelector(".eulen-progress-fill")!.getBoundingClientRect();
      // The part of the ink the track shows.
      const left = Math.max(track.left, fill.left);
      const right = Math.min(track.right, fill.right);
      return { start: (track.right - right) / track.width, share: (right - left) / track.width };
    });
    expect(inked.start).toBeCloseTo(0, 2);
    expect(inked.share).toBeCloseTo(0.42, 2);
  });

  test("a shimmering label's words change at once, so none is left unpainted (MorphText)", async ({
    page,
  }) => {
    // Switching language changes every word of the pending label while it shimmers. A changed word
    // held by a finished animation sat on a layer the shimmer's text-clipped light could not paint, and
    // stayed invisible (2026-12-13): inside a shimmer, changed words must not animate at all.
    // Switching to Arabic redraws the whole playground, which costs a second load.
    test.slow();
    await openPlayground(page, "ar", { section: "progress-bar", timeout: 15_000 });
    const pending = page.locator('#progress-bar .eulen-progress[data-status="pending"]').first();
    await centerInView(pending);
    await expect(pending.locator("[data-shimmer]")).toHaveCount(1);
    const words = await pending.evaluate((element) =>
      [...element.querySelectorAll("[data-shimmer] .eulen-morph-word[data-changed]")].map(
        (word) => ({
          animating: word.getAnimations().length > 0,
          name: getComputedStyle(word).animationName,
        }),
      ),
    );
    // The language switch changed the label's words, and none of them animates or is set to.
    expect(words.length).toBeGreaterThan(0);
    expect(words.filter((word) => word.animating || word.name !== "none")).toEqual([]);
    await expect(pending.locator(".eulen-progress-label")).toContainText("جارٍ جلب ملفك");
  });
});

// ---------- Drop Zone ----------

/** Files held by the pointer, made in the page: names and types only. */
type Held = readonly { name: string; type: string }[];

/** Dispatches a drag event carrying files at an element; false when something canceled it. */
async function dragAt(
  target: Locator,
  type: "dragenter" | "dragover" | "drop",
  files: Held,
): Promise<boolean> {
  return target.evaluate(
    (element, args) => {
      const data = new DataTransfer();
      for (const file of args.files) {
        data.items.add(new File(["x"], file.name, { type: file.type }));
      }
      return element.dispatchEvent(
        new DragEvent(args.type, { dataTransfer: data, bubbles: true, cancelable: true }),
      );
    },
    { type, files },
  );
}

/** Files carried into the window from outside it: the first `dragenter` the page sees. */
async function filesEnterWindow(page: Page, files: Held): Promise<void> {
  await page.evaluate((held) => {
    const data = new DataTransfer();
    for (const file of held) data.items.add(new File(["x"], file.name, { type: file.type }));
    window.dispatchEvent(new DragEvent("dragenter", { dataTransfer: data, cancelable: true }));
  }, files);
}

const PDF = { name: "lecture-notes.pdf", type: "application/pdf" };
const PHOTO = { name: "lab-photo.png", type: "image/png" };

test.describe("drop zone", () => {
  test("Choose files is the way every input reaches the picker, described by what may be added", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "drop-zone", timeout: 15_000 });
    const several = specimen(page, "drop-zone", "Several files");
    await centerInView(several);
    const choose = several.getByRole("button", { name: "Choose files" });
    await expect(choose).toHaveAccessibleDescription("PDF, Word or pictures, up to 25 MB each");

    const chooser = page.waitForEvent("filechooser");
    await choose.focus();
    await page.keyboard.press("Enter");
    const picker = await chooser;
    expect(picker.isMultiple()).toBe(true);
    await picker.setFiles([
      { name: "lecture-notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") },
    ]);
    await expect(several).toContainText("lecture-notes.pdf");
  });

  test("files held over the window light its edge; over it, its words change; dropped, they are added", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "drop-zone", timeout: 15_000 });
    const several = specimen(page, "drop-zone", "Several files");
    await centerInView(several);
    const zone = several.locator(".eulen-drop-zone");
    await expect(zone).toHaveAttribute("data-reach", "idle");

    await filesEnterWindow(page, [PDF, PHOTO]);
    await expect(zone).toHaveAttribute("data-reach", "near");
    await dragAt(zone, "dragenter", [PDF, PHOTO]);
    await expect(zone).toHaveAttribute("data-reach", "over");
    await expect(zone.locator(".eulen-drop-zone-title")).toContainText("Drop to add them");

    // Taken by the zone: the browser does not open them.
    expect(await dragAt(zone, "drop", [PDF, PHOTO])).toBe(false);
    await expect(zone).toHaveAttribute("data-reach", "idle");
    await expect(zone.locator(".eulen-drop-zone-title")).toContainText("Drag files here");
    await expect(several).toContainText("lecture-notes.pdf");
    await expect(several).toContainText("lab-photo.png");
  });

  test("where one file is asked for, a drop of several is refused in place and said; one is taken", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "drop-zone", timeout: 15_000 });
    const one = specimen(page, "drop-zone", "One file");
    await centerInView(one);
    const zone = one.locator(".eulen-drop-zone");
    const choose = one.getByRole("button", { name: "Choose a file" });

    await dragAt(zone, "drop", [PDF, PHOTO]);
    await expect(zone.locator(".eulen-drop-zone-hint[data-refused]")).toHaveText(
      "Add one file at a time.",
    );
    await expect(zone.locator("output")).toHaveText("Add one file at a time.");
    // What may be added stays beside the refusal.
    await expect(choose).toHaveAccessibleDescription(
      "Add one file at a time. One EndNote export, .ris, .bib or .xml, up to 20 MB",
    );
    await expect(one).not.toContainText("lecture-notes.pdf");

    await dragAt(zone, "drop", [{ name: "endnote-export.ris", type: "" }]);
    await expect(one).toContainText("endnote-export.ris");
    await expect(choose).toHaveAccessibleDescription(
      "One EndNote export, .ris, .bib or .xml, up to 20 MB",
    );
    await expect(zone.locator("output")).toHaveText("");
  });

  test("a disabled zone takes nothing and keeps saying why", async ({ page }) => {
    await openPlayground(page, "en", { section: "drop-zone", timeout: 15_000 });
    const full = specimen(page, "drop-zone", "Nothing more can be added");
    await centerInView(full);
    const zone = full.locator(".eulen-drop-zone");
    const choose = full.getByRole("button", { name: "Choose files" });
    await expect(choose).toBeDisabled();
    await expect(zone.locator(".eulen-drop-zone-title")).toHaveCount(0);
    await expect(choose).toHaveAccessibleDescription(
      "You’ve attached 10 files, the most for one message.",
    );
    await filesEnterWindow(page, [PDF]);
    await dragAt(zone, "dragenter", [PDF]);
    await expect(zone).toHaveAttribute("data-reach", "idle");
  });

  test("files let go beside the zone are refused, not opened by the browser", async ({ page }) => {
    await openPlayground(page, "en", { section: "drop-zone", timeout: 15_000 });
    const heading = page.locator("#drop-zone h2").first();
    await filesEnterWindow(page, [PDF]);
    expect(await dragAt(heading, "dragover", [PDF])).toBe(false);
    expect(await dragAt(heading, "drop", [PDF])).toBe(false);
    await expect(page).toHaveURL(/\/preview/);
    await expect(page.locator("#drop-zone .eulen-drop-zone").first()).toHaveAttribute(
      "data-reach",
      "idle",
    );
  });

  test("the zones held over, and the refusal, meet WCAG 2.2 AA", async ({ page, browserName }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "en", { section: "drop-zone", timeout: 15_000 });
    const several = specimen(page, "drop-zone", "Several files");
    await filesEnterWindow(page, [PDF]);
    await dragAt(several.locator(".eulen-drop-zone"), "dragenter", [PDF]);
    await dragAt(specimen(page, "drop-zone", "One file").locator(".eulen-drop-zone"), "drop", [
      PDF,
      PHOTO,
    ]);
    await settle(page.locator("#drop-zone"));
    expect(await wcagViolations(page, [], ["#drop-zone"])).toEqual([]);
  });
});

// ---------- Popover ----------

test.describe("popover", () => {
  test("explains in place: named and described, focus in, Escape returns it to the control", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "popover", timeout: 15_000 });
    const trigger = page
      .locator("#popover")
      .getByRole("button", { name: "Slides, not in your plan" });
    await centerInView(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Not in your plan" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(
      "Slides aren’t part of your plan. You can write documents on any plan.",
    );
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect
      .poll(() => dialog.evaluate((node) => node.contains(document.activeElement)))
      .toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("one small task: an empty name is refused under the field, a new one is kept", async ({
    page,
  }) => {
    await openPlayground(page, "en", { section: "popover", timeout: 15_000 });
    const task = specimen(page, "popover", "One small task");
    await centerInView(task);
    const rename = task.getByRole("button", { name: "Rename" });
    await rename.click();

    const dialog = page.getByRole("dialog", { name: "Rename this set" });
    const field = dialog.getByRole("textbox", { name: "Name" });
    await expect(field).toHaveValue("Cell biology, chapter 4");
    await field.fill("");
    await field.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(field).toHaveAccessibleDescription(/Give the set a name\./);

    await field.fill("Cell biology, final review");
    await field.press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(task.locator(".pg-popover-name")).toHaveText("Cell biology, final review");

    // Cancel closes it without keeping the draft, and gives focus back to the button.
    await rename.click();
    await dialog.getByRole("textbox", { name: "Name" }).fill("Something else");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rename).toBeFocused();
    await expect(task.locator(".pg-popover-name")).toHaveText("Cell biology, final review");
  });

  test("in Arabic it keeps the interface's language and direction, and its start side is the right", async ({
    page,
  }) => {
    // Switching to Arabic redraws the whole playground, which costs a second load.
    test.slow();
    await openPlayground(page, "ar", { section: "popover", timeout: 15_000 });
    const trigger = page.locator("#popover").getByRole("button", { name: "عند البداية" });
    await centerInView(trigger);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "المصادر" });
    await expect(dialog).toHaveAttribute("dir", "rtl");
    await expect(dialog).toHaveAttribute("lang", "ar");
    await settle(dialog);
    const [panel, control] = await Promise.all([dialog.boundingBox(), trigger.boundingBox()]);
    if (!panel || !control) throw new Error("not on screen");
    expect(panel.x).toBeGreaterThanOrEqual(control.x + control.width);
  });

  test("open, it meets WCAG 2.2 AA", async ({ page, browserName }) => {
    await guardFirefoxAriaReflection(page, browserName);
    await openPlayground(page, "en", { section: "popover", timeout: 15_000 });
    const trigger = page
      .locator("#popover")
      .getByRole("button", { name: "Slides, not in your plan" });
    await centerInView(trigger);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Not in your plan" });
    await settle(dialog);
    expect(await wcagViolations(page, ["target-size"], ["#popover", ".eulen-popover"])).toEqual([]);
  });
});
