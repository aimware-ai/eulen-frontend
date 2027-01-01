/// <reference lib="dom" />
import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, putOnPlan, type Session } from "./backend";

/**
 * The Writer's spreadsheet and slides against a real eulen-backend (31-writer-architecture.md §17,
 * 32-writer.md §14): each started from the list, written in its editor in English and Arabic and saved
 * as it is typed; Eulen's suggestion reviewed change by change, one accepted and one rejected, and what
 * the backend stores checked; a spreadsheet's whole number accepted from a suggestion (the backend reads
 * `2` and `2.0` as the same cell, eulen-backend `writer_content._canonical`); and a plan that ended:
 * the kinds locked in the list, an existing spreadsheet read-only with its download. The suggestions are
 * the backend's own drafting, answered by the scripted provider (`provider/server.mjs`, `draftFor`).
 */

/** The scripted provider's words (`draftFor`). */
const DRAFT_CELL = "Eulen's label";
const DRAFT_SLIDE_TITLE = "Eulen's clearer title";
const DRAFT_SLIDE_ADDED = "Summary, drafted by Eulen";

const cellSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean()]).nullable().optional(),
  formula: z.string().nullable().optional(),
});
const sheetSchema = z.object({
  id: z.uuid(),
  kind: z.literal("sheet"),
  version: z.number(),
  content: z.object({
    sheets: z.array(z.object({ name: z.string(), cells: z.record(z.string(), cellSchema) })),
  }),
});
const slidesSchema = z.object({
  id: z.uuid(),
  kind: z.literal("slides"),
  version: z.number(),
  content: z.object({
    slides: z.array(
      z.object({
        title: z.string(),
        bullets: z.array(z.string()),
        notes: z.string().nullable().optional(),
      }),
    ),
  }),
});
const revisionSchema = z.object({ id: z.uuid(), origin: z.string() });

async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

async function saved(page: Page) {
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
}

const cell = (page: Page, address: string) =>
  page.locator(`[role="gridcell"][data-cell="${address}"]`);

test("a spreadsheet is written in both digit systems, saved as typed, and a suggestion's whole number accepted", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await putOnPlan(student, "plus");
  await openApp(page, student, "/writer");
  await page.getByRole("button", { name: "New spreadsheet" }).click();
  await expect(page).toHaveURL(/\/writer\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1) ?? "";
  await expect(page.getByRole("heading", { level: 1, name: "Untitled spreadsheet" })).toBeVisible();
  await expect(page.getByRole("grid", { name: /Sheet 1/ })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);

  // Typed as a student types: Tab across, Enter down; Arabic-Indic digits and its decimal mark are a number.
  await cell(page, "A1").click();
  await page.keyboard.type("Mass");
  await page.keyboard.press("Tab");
  await page.keyboard.type("٣٫٥");
  await page.keyboard.press("Enter");
  await cell(page, "A2").click();
  await page.keyboard.type("الماء");
  await page.keyboard.press("Tab");
  await page.keyboard.type("=B1*2");
  await page.keyboard.press("Enter");
  await saved(page);

  let stored = sheetSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.content.sheets[0]?.cells).toEqual({
    A1: { value: "Mass" },
    B1: { value: 3.5 },
    A2: { value: "الماء" },
    B2: { formula: "B1*2" },
  });
  // A formula's result is in its cell, the formula in the bar (31 §17.11).
  await expect(cell(page, "B2")).toContainText("Formula result: \u20687\u2069");
  await cell(page, "B2").click();
  await expect(page.getByRole("textbox", { name: /^Content of cell/ })).toHaveValue("=B1*2");
  // The Arabic text reads in its own direction inside the English grid.
  await expect(cell(page, "A2")).toContainText("الماء");

  // Eulen's suggestion for the whole spreadsheet: A1 relabelled, and a whole number added under the rows.
  await page.getByRole("button", { name: "Ask Eulen" }).click();
  await page
    .getByRole("textbox", { name: "What should change?" })
    .fill("Label the columns clearly");
  await page.getByRole("radio", { name: "The whole spreadsheet" }).check();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  const first = page.getByRole("group", { name: "Change 1 of 2" });
  const second = page.getByRole("group", { name: "Change 2 of 2" });
  await expect(first).toBeVisible({ timeout: 30_000 });
  await expect(first).toContainText(DRAFT_CELL);
  expect(await wcagViolations(page)).toEqual([]);
  await first.getByRole("button", { name: "Reject" }).click();
  await second.getByRole("button", { name: "Accept" }).click();
  await page.getByRole("button", { name: "Finish review" }).click();
  await expect(page.getByRole("grid", { name: /Sheet 1/ })).toBeVisible();

  // What was kept is the student's own A1; what was accepted is Eulen's `2.0`, sent back by the browser
  // as `2` and accepted by the backend as the same cell.
  stored = sheetSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  const cells = stored.content.sheets[0]?.cells ?? {};
  expect(cells["A1"]).toEqual({ value: "Mass" });
  expect(cells["B3"]?.value).toBe(2);
  const revisions = z
    .array(revisionSchema)
    .parse(await apiGet(student, `/v1/documents/${id}/revisions`));
  expect(revisions[0]?.origin).toBe("assistant");

  // An ask about the selected cells: A1:B1, chosen with the keyboard, is the part Eulen rewrites, and
  // nothing outside it changes.
  await cell(page, "A1").click();
  await page.keyboard.press("Shift+ArrowRight");
  await page.getByRole("button", { name: "Ask Eulen" }).click();
  await page.getByRole("textbox", { name: "What should change?" }).fill("Clearer header");
  await page.getByRole("radio", { name: /^The selected cells, .*A1:B1/ }).check();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  const only = page.getByRole("group", { name: "Change 1 of 1" });
  await expect(only).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Accept all" }).click();
  await page.getByRole("button", { name: "Finish review" }).click();
  await expect(page.getByRole("grid", { name: /Sheet 1/ })).toBeVisible();
  stored = sheetSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.content.sheets[0]?.cells).toMatchObject({
    A1: { value: DRAFT_CELL },
    B1: { value: 2 },
    A2: { value: "الماء" },
    B2: { formula: "B1*2" },
    B3: { value: 2 },
  });
  // Eulen's 2 in B1 is calculated through, as the student's own edit would be.
  await expect(cell(page, "B2")).toContainText("Formula result: \u20684\u2069");

  // A spreadsheet downloads as a workbook or as CSV.
  await page.getByRole("button", { name: "Download" }).click();
  await expect(page.getByRole("menuitem", { name: "Excel workbook (.xlsx)" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "CSV" })).toBeVisible();
});

test("formulas are calculated as they are written, in both digit systems, and exported as written", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await putOnPlan(student, "plus");
  await openApp(page, student, "/writer");
  await page.getByRole("button", { name: "New spreadsheet" }).click();
  await expect(page).toHaveURL(/\/writer\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1) ?? "";
  await expect(page.getByRole("grid", { name: /Sheet 1/ })).toBeVisible();
  const bar = page.getByRole("textbox", { name: /^Content of cell/ });

  // Each typed in its cell and written with Enter, as a student enters a column.
  const write = async (address: string, typed: string) => {
    await cell(page, address).click();
    await page.keyboard.type(typed);
    await page.keyboard.press("Enter");
  };
  await write("A1", "2");
  await write("A2", "3");
  await write("A3", "=SUM(A1:A2)");
  // Typed with Arabic-Indic digits and the Arabic comma: saved as every spreadsheet reads it.
  await write("A4", "=SUM(A١،A٢)*٢");
  await write("A5", "=A1/0");
  await write("A6", "=NPV(0.1,A1)");
  await write("B1", "=B2+1");
  await write("B2", "=B1+1");
  await write("C1", '="Total: "&A3');
  await saved(page);

  await expect(cell(page, "A3")).toContainText("Formula result: \u20685\u2069");
  await expect(cell(page, "A4")).toContainText("Formula result: \u206810\u2069");
  await expect(cell(page, "A5")).toContainText(
    "Formula error \u2068#DIV/0!\u2069: This formula, or a cell it uses, divides by zero.",
  );
  await expect(cell(page, "B1")).toContainText("Formula error \u2068#CIRC!\u2069");
  await expect(cell(page, "B2")).toContainText("Formula error \u2068#CIRC!\u2069");
  await expect(cell(page, "C1")).toContainText("Total: 5");
  // A function the app does not calculate is shown as written, and the bar says where it is calculated.
  await expect(cell(page, "A6")).toHaveText("Formula =NPV(0.1,A1)");
  await cell(page, "A6").click();
  await expect(bar).toHaveValue("=NPV(0.1,A1)");
  await expect(
    page.getByText(
      "This formula isn’t calculated here. It’s calculated when the file is opened in a spreadsheet app.",
    ),
  ).toBeVisible();
  // An error is explained under the bar too.
  await cell(page, "A5").click();
  await expect(bar).toHaveAccessibleDescription(
    "This formula, or a cell it uses, divides by zero.",
  );
  await cell(page, "A4").click();
  await expect(bar).toHaveValue("=SUM(A1,A2)*2");
  expect(await wcagViolations(page)).toEqual([]);

  const stored = sheetSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.content.sheets[0]?.cells).toEqual({
    A1: { value: 2 },
    A2: { value: 3 },
    A3: { formula: "SUM(A1:A2)" },
    A4: { formula: "SUM(A1,A2)*2" },
    A5: { formula: "A1/0" },
    A6: { formula: "NPV(0.1,A1)" },
    B1: { formula: "B2+1" },
    B2: { formula: "B1+1" },
    C1: { formula: '"Total: "&A3' },
  });

  // An edit is calculated through everything that reads it; breaking the cycle clears it.
  await write("A1", "4");
  await write("B2", "1");
  await expect(cell(page, "A3")).toContainText("Formula result: \u20687\u2069");
  await expect(cell(page, "A4")).toContainText("Formula result: \u206814\u2069");
  await expect(cell(page, "C1")).toContainText("Total: 7");
  await expect(cell(page, "B1")).toContainText("Formula result: \u20682\u2069");
  await saved(page);

  // Opened again, the results are calculated again from what was saved.
  await page.reload();
  await expect(cell(page, "A3")).toContainText("Formula result: \u20687\u2069", {
    timeout: 15_000,
  });
  await expect(cell(page, "A5")).toContainText("#DIV/0!");

  // The export carries the formulas as written, for the spreadsheet application to calculate.
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("button", { name: "Download" }).click();
  await page.getByRole("menuitem", { name: "CSV" }).click();
  const file = await (await download).path();
  const csv = await readFile(file, "utf8");
  expect(csv).toContain("=SUM(A1:A2)");
  expect(csv).toContain("=SUM(A1,A2)*2");
  expect(csv).toContain("=NPV(0.1,A1)");
});

test("slides are written in both languages, and a suggestion reviewed slide by slide", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await putOnPlan(student, "plus");
  await openApp(page, student, "/writer");
  await page.getByRole("button", { name: "New slides" }).click();
  await expect(page).toHaveURL(/\/writer\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1) ?? "";
  await expect(page.getByRole("heading", { level: 1, name: "Untitled slides" })).toBeVisible();

  await page.getByRole("textbox", { name: "Slide title" }).fill("Photosynthesis");
  await page.getByRole("textbox", { name: "Slide title" }).press("Enter");
  await page.keyboard.type("Light");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Water");
  await page.getByRole("textbox", { name: "Speaker notes" }).fill("Start with a leaf.");
  await page.getByRole("button", { name: "Add slide" }).click();
  await page.keyboard.type("عملية البناء الضوئي");
  await saved(page);
  expect(await wcagViolations(page)).toEqual([]);

  let stored = slidesSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.content.slides).toEqual([
    { title: "Photosynthesis", bullets: ["Light", "Water"], notes: "Start with a leaf." },
    { title: "عملية البناء الضوئي", bullets: [] },
  ]);

  // The whole deck: the first slide rewritten, a slide added at the end. Keep the rewrite, refuse the addition.
  await page.getByRole("button", { name: "Ask Eulen" }).click();
  await page
    .getByRole("textbox", { name: "What should change?" })
    .fill("Make the first slide plainer");
  await page.getByRole("radio", { name: "All the slides" }).check();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  const first = page.getByRole("group", { name: "Change 1 of 2" });
  const second = page.getByRole("group", { name: "Change 2 of 2" });
  await expect(first).toBeVisible({ timeout: 30_000 });
  await expect(second).toContainText(DRAFT_SLIDE_ADDED);
  await first.getByRole("button", { name: "Accept" }).click();
  await second.getByRole("button", { name: "Reject" }).click();
  await page.getByRole("button", { name: "Finish review" }).click();
  await expect(page.getByRole("textbox", { name: "Slide title" })).toBeVisible();

  stored = slidesSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.content.slides.map((slide) => slide.title)).toEqual([
    DRAFT_SLIDE_TITLE,
    "عملية البناء الضوئي",
  ]);

  // The history says whose change it was.
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByRole("list", { name: "Versions" })).toContainText("Eulen’s change");
  await page.getByRole("button", { name: "Close history" }).click();

  // An ask about one slide: the second, chosen in the outline, is the part Eulen rewrites.
  await page
    .getByRole("navigation", { name: "Slides" })
    .getByRole("button", { name: /عملية البناء الضوئي/ })
    .click();
  await page.getByRole("button", { name: "Ask Eulen" }).click();
  await page.getByRole("textbox", { name: "What should change?" }).fill("Plainer, please");
  await page.getByRole("radio", { name: /^This slide/ }).check();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("group", { name: "Change 1 of 1" })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Accept all" }).click();
  await page.getByRole("button", { name: "Finish review" }).click();
  await expect(page.getByRole("textbox", { name: "Slide title" })).toBeVisible();
  stored = slidesSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.content.slides.map((slide) => slide.title)).toEqual([
    DRAFT_SLIDE_TITLE,
    DRAFT_SLIDE_TITLE,
  ]);
});

test("after a plan ends, spreadsheets and slides are shown locked, and an existing one read-only", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await putOnPlan(student, "plus");
  const response = await fetch(`${API}/v1/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${student.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: "sheet",
      title: "Lab results",
      content: { sheets: [{ name: "Data", cells: { A1: { value: "Mass" } } }] },
    }),
  });
  expect(response.status, await response.clone().text()).toBe(201);
  const { id } = z.object({ id: z.uuid() }).parse(await response.json());
  await putOnPlan(student, "idle");

  await openApp(page, student, "/writer");
  const locked = page.getByRole("button", { name: "New spreadsheet, not in your plan" });
  await expect(locked).toBeVisible();
  await expect(page.getByRole("button", { name: "New slides, not in your plan" })).toBeVisible();
  await locked.click();
  await expect(
    page.getByText(
      "Spreadsheets and slides aren’t part of your plan. You can write documents on any plan.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: /Lab results/ }).click();
  await expect(
    page.getByText("Editing spreadsheets isn’t part of your plan.", { exact: false }),
  ).toBeVisible();
  await expect(cell(page, "A1")).toHaveText("Mass");
  // Read, not written: typing on a cell changes nothing, and nothing is sent, even after the pause a
  // save waits for (1.5 s).
  const saves: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PATCH" && request.url().includes(`/v1/documents/${id}`)) {
      saves.push(request.url());
    }
  });
  await cell(page, "A1").click();
  await page.keyboard.type("x");
  await page.keyboard.press("Enter");
  await expect(cell(page, "A1")).toHaveText("Mass");
  await page.waitForTimeout(2_500);
  expect(saves).toEqual([]);
  const stored = sheetSchema.parse(await apiGet(student, `/v1/documents/${id}`));
  expect(stored.version).toBe(1);
  await expect(page.getByRole("button", { name: "Ask Eulen" })).toBeDisabled();
  await page.getByRole("button", { name: "Download" }).click();
  await expect(page.getByRole("menuitem", { name: "Excel workbook (.xlsx)" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
});

for (const width of [1280, 420]) {
  test(`feedback's quote is brought into view in a spreadsheet and a deck, at ${width}px`, async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const student = await newStudent();
    await putOnPlan(student, "plus");
    const make = async (kind: string, title: string, content: unknown): Promise<string> => {
      const response = await fetch(`${API}/v1/documents`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${student.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ kind, title, content }),
      });
      expect(response.status, await response.clone().text()).toBe(201);
      return z.object({ id: z.uuid() }).parse(await response.json()).id;
    };
    const showQuote = async (title: string, away: () => Promise<void>, quote?: string) => {
      if (width >= 1000) {
        await page.getByRole("button", { name: "Feedback", exact: true }).click();
      } else {
        await page.getByRole("button", { name: new RegExp(`^More for .*${title}`) }).click();
        await page.getByRole("menuitem", { name: "Feedback" }).click();
      }
      const panel = page.getByRole("region", { name: "Feedback" });
      if (quote !== undefined) {
        await panel
          .getByRole("textbox", { name: "Instructions (optional)" })
          .fill(`Quote: ${quote}`);
      }
      await panel.getByRole("button", { name: "Get feedback" }).click();
      const show = panel.getByRole("button", { name: "Show in document" });
      await expect(show).toBeVisible({ timeout: 30_000 });
      await away();
      await show.dispatchEvent("click");
    };
    await page.setViewportSize({ width, height: 800 });

    const rows = Object.fromEntries(
      Array.from({ length: 200 }, (_, at) => [`A${at + 1}`, { value: `Expense number ${at + 1}` }]),
    );
    const sheet = await make("sheet", "Long budget", { sheets: [{ name: "Costs", cells: rows }] });
    await openApp(page, student, `/writer/${sheet}`);
    await expect(cell(page, "A1")).toBeVisible();
    // The quoted cell is the active one already, and the grid is scrolled far from it.
    await showQuote("Long budget", async () => {
      const grid = page.getByRole("grid", { name: /Costs/ });
      await grid.hover();
      await page.mouse.wheel(0, 4000);
      await expect(cell(page, "A1")).not.toBeInViewport({ timeout: 5_000 });
    });
    await expect(cell(page, "A1")).toBeInViewport({ ratio: 1 });

    // Words deep in the speaker notes of a slide that is not the one shown: the field scrolls to them.
    const words = "Roots drink before the leaves do.";
    const lines = Array.from({ length: 60 }, (_, at) => `Remember this, number ${at + 1}.`);
    const deck = await make("slides", "Long deck", {
      slides: [
        { title: "How plants get energy", bullets: ["Light"] },
        {
          title: "Water",
          bullets: ["Roots"],
          notes: [...lines.slice(0, 40), words, ...lines.slice(40)].join("\n"),
        },
      ],
    });
    await page.goto(`/writer/${deck}`);
    const heading = page.getByRole("textbox", { name: "Slide title" });
    await expect(heading).toHaveValue("How plants get energy");
    await showQuote("Long deck", () => Promise.resolve(), words);
    await expect(heading).toHaveValue("Water");
    const notes = page.getByRole("textbox", { name: "Speaker notes" });
    await expect(notes).toBeFocused();
    await expect(notes).toBeInViewport();
    // The page moves the words into sight over a frame or more, so it is asked until it has.
    const shown = () =>
      notes.evaluate((field) => {
        if (!(field instanceof HTMLTextAreaElement)) throw new TypeError("not the notes");
        const line = Number.parseFloat(getComputedStyle(field).lineHeight);
        return {
          selected: field.value.slice(field.selectionStart, field.selectionEnd),
          // The words are the 41st line of the notes.
          from: 40 * line - field.scrollTop,
          top: field.getBoundingClientRect().top,
          room: field.clientHeight,
          line,
        };
      });
    await expect(async () => {
      const { selected, from, top, room, line } = await shown();
      expect(selected).toBe(words.slice(0, -1));
      expect(from).toBeGreaterThanOrEqual(0);
      expect(from + line).toBeLessThanOrEqual(room);
      expect(top + from).toBeGreaterThanOrEqual(0);
      expect(top + from + line).toBeLessThanOrEqual(800);
    }).toPass({ timeout: 5_000 });
  });
}
