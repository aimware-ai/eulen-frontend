/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { createIntl } from "react-intl";
import { formatFileSize } from "../../src/components/attachment/file";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, type Session } from "./backend";

/**
 * The Library against a real eulen-backend (25-library-architecture.md §15, 26-library.md): what a
 * student does through the Library's screens, checked against what the backend stores. Files go to the
 * stack's object storage, which enforces the bucket's CORS rule, and are read by the backend's own
 * ingestion worker; the list, search, edits, removal and restore are the backend's own.
 */

/** Opens the app signed in as `session`, at `path`. */
async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const itemSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  title: z.string(),
  tags: z.array(z.string()),
  note: z.string().nullable(),
  ingest_status: z.string().nullable(),
});

const storedItem = async (session: Session, id: string) =>
  itemSchema.parse(await apiGet(session, `/v1/library/items/${id}`));

const storedItems = async (session: Session, query = "") =>
  z.array(itemSchema).parse(await apiGet(session, `/v1/library/items${query}`));

/** Adds `files` through the Library's Add files button, as a student does. */
async function addFiles(
  page: Page,
  files: { name: string; mimeType: string; buffer: Buffer }[],
): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add files" }).click();
  await (await chooser).setFiles(files);
}

const list = (page: Page) => page.getByRole("list", { name: "Your Library" });
const row = (page: Page, title: string) =>
  list(page).getByRole("listitem").filter({ hasText: title });

test("a file added goes to storage, is read, and the same file again is not added twice", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  await openApp(page, student, "/library");
  await expect(page.getByRole("heading", { name: "Your Library is empty." })).toBeVisible();

  const notes = {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(`Photosynthesis turns light into chemical energy (${randomUUID()}).\n`),
  };
  await addFiles(page, [notes]);

  // Read by the backend's worker: "Reading" shows, then goes, in place.
  await expect(row(page, "notes.txt")).toBeVisible({ timeout: 30_000 });
  await expect(row(page, "notes.txt").getByText("Reading")).toBeHidden({ timeout: 60_000 });
  await expect
    .poll(async () => (await storedItems(student)).map((each) => each.ingest_status))
    .toEqual(["ready"]);
  const [stored] = await storedItems(student);
  expect(stored).toMatchObject({ kind: "upload", title: "notes.txt", ingest_status: "ready" });

  // The same bytes again: the backend answers with the item already there, and nothing is added.
  await addFiles(page, [notes]);
  await expect(page.getByText("Already in your Library")).toBeVisible({ timeout: 30_000 });
  expect((await storedItems(student)).map((each) => each.id)).toEqual([stored?.id]);

  // A Library with an item read, against WCAG 2.2 AA (CLAUDE.md §4.4).
  expect(await wcagViolations(page)).toEqual([]);
});

test("an item's tags, note and title save to the backend; removing it goes with Undo, and Undo restores it", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student, "/library");
  await addFiles(page, [
    {
      name: "lecture-4.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(`Carnot cycles and entropy (${randomUUID()}).\n`),
    },
  ]);
  // The row first: "Reading" is hidden before the row exists, too.
  await expect(row(page, "lecture-4.txt")).toBeVisible({ timeout: 30_000 });
  await expect(row(page, "lecture-4.txt").getByText("Reading")).toBeHidden({ timeout: 60_000 });
  await expect
    .poll(async () => (await storedItems(student)).map((each) => each.ingest_status))
    .toEqual(["ready"]);
  const [created] = await storedItems(student);
  if (created === undefined) throw new Error("The backend stored no item for lecture-4.txt");
  const { id } = created;

  await list(page)
    .getByRole("link", { name: /lecture-4\.txt/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/library/${id}$`));

  const tag = page.getByRole("textbox", { name: "Add a tag" });
  await tag.fill("thermo");
  await tag.press("Enter");
  await expect(page.getByRole("button", { name: "Remove tag thermo" })).toBeVisible();
  await expect.poll(async () => (await storedItem(student, id)).tags).toEqual(["thermo"]);

  await page.getByRole("textbox", { name: "Your note" }).fill("Read before the midterm.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  expect((await storedItem(student, id)).note).toBe("Read before the midterm.");

  await page.getByRole("button", { name: /More for lecture-4\.txt/ }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("Lecture 4");
  await title.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "Lecture 4" })).toBeVisible();
  await expect.poll(async () => (await storedItem(student, id)).title).toBe("Lecture 4");

  // Search goes to the backend, through the address.
  await page.goto("/library?q=lecture");
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await page
    .getByRole("searchbox", { name: "Search your Library" })
    .fill(`nothing-${randomUUID()}`);
  await expect(page.getByRole("heading", { name: "No items match." })).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);

  await row(page, "Lecture 4")
    .getByRole("button", { name: /More for Lecture 4/ })
    .click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "Your Library is empty." })).toBeVisible();
  await expect.poll(async () => (await storedItems(student)).length).toBe(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Lecture 4")).toBeVisible();
  expect(await storedItem(student, id)).toMatchObject({
    title: "Lecture 4",
    tags: ["thermo"],
    note: "Read before the midterm.",
  });
});

test("the Library's limits and storage are the backend's own", async ({ page }) => {
  const student = await newStudent();
  const limits = z
    .object({ storage: z.object({ allowance_bytes: z.number(), used_bytes: z.number() }) })
    .parse(await apiGet(student, "/v1/capabilities/library"));
  expect(limits.storage.used_bytes).toBe(0);
  await openApp(page, student, "/library");
  // The storage line reads the allowance the backend reports, not one the client assumes.
  const intl = createIntl({ locale: "en" });
  await expect(
    page.getByText(
      `${formatFileSize(0, intl)} of ${formatFileSize(limits.storage.allowance_bytes, intl)} used`,
    ),
  ).toBeVisible();
  // Signed out, the Library's API refuses: nothing of it is public.
  expect((await fetch(`${API}/v1/library/items`)).status).toBe(401);
});
