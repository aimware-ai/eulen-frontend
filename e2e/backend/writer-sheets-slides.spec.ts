/// <reference lib="dom" />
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
  // A formula is shown as written, never as a number the app did not compute.
  // Said to be a formula ("Formula", for assistive technology), and shown as written.
  await expect(cell(page, "B2")).toHaveText("Formula =B1*2");
  await cell(page, "B2").click();
  await expect(
    page.getByText("Calculated when the file is opened in a spreadsheet app."),
  ).toBeVisible();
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

  // A spreadsheet downloads as a workbook or as CSV.
  await page.getByRole("button", { name: "Download" }).click();
  await expect(page.getByRole("menuitem", { name: "Excel workbook (.xlsx)" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "CSV" })).toBeVisible();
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
    .getByRole("region", { name: "Slides" })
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
