/// <reference lib="dom" />
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, readablePdf, type Session } from "./backend";

/**
 * The reader against a real eulen-backend (34-reader-architecture.md §14): a ready PDF of the student's
 * own read from the stack's object storage through the presigned address the backend signs and the
 * bucket's CORS rule; a citation of it opened beside its answer at the sentence, through
 * `GET /v1/citations/{id}/source`; and the same citation refused to another account.
 */

const LECTURE = fileURLToPath(new URL("../fixtures/reader/lecture.pdf", import.meta.url));
const TITLE = "Lecture 4 – Thermodynamics.pdf";
const QUOTE =
  "The efficiency of a Carnot engine depends only on the temperatures of its two reservoirs.";

async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const pageField = (page: Page) => page.getByRole("textbox", { name: "Page number" });

test.beforeEach(({ browserName }) => {
  test.setTimeout(test.info().timeout * (browserName === "chromium" ? 2 : 3));
});

test("a ready PDF of the student's own is read from storage, from its Library page", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const seeded = await readablePdf(student, LECTURE, TITLE, QUOTE);
  await openApp(page, student, `/library/${seeded.item_id}`);

  await page.getByRole("link", { name: "Read" }).click();
  await expect(page).toHaveURL(new RegExp(`/read/library/${seeded.item_id}$`));
  await expect(pageField(page)).toHaveValue("1", { timeout: 30_000 });
  await expect(page.getByText("of 6")).toBeVisible();
  await expect(
    page.locator(".textLayer span").filter({ hasText: "Thermodynamics" }).first(),
  ).toBeAttached({ timeout: 20_000 });
  expect(await wcagViolations(page)).toEqual([]);
});

test("a citation of the student's own file opens beside its answer, at the sentence", async ({
  page,
}) => {
  const student = await newStudent();
  const seeded = await readablePdf(student, LECTURE, TITLE, QUOTE);
  expect(await apiGet(student, `/v1/citations/${seeded.citation_id}/source`)).toMatchObject({
    kind: "library_item",
    id: seeded.item_id,
    page: 3,
    quote: QUOTE,
  });

  // Wide enough that the source sits beside the conversation (88 rem), as a complementary region.
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openApp(page, student, `/chat/${seeded.thread_id}?source=${seeded.citation_id}`);
  const panel = page.getByRole("complementary", { name: TITLE });
  await expect(panel.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 30_000 });
  await expect(panel.getByRole("textbox", { name: "Page number" })).toHaveValue("3");
  // The answer stays where it was beside it.
  await expect(
    page.getByRole("main").getByText("It depends on the two temperatures alone."),
  ).toBeVisible();

  await panel.getByRole("link", { name: "Open in the reader" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/read/library/${seeded.item_id}\\?citation=${seeded.citation_id}`),
  );
  await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 30_000 });
});

test("another account learns nothing of a student's citation or file", async () => {
  const owner = await newStudent();
  const seeded = await readablePdf(owner, LECTURE, TITLE, QUOTE);
  const other = await newStudent();
  for (const path of [
    `/v1/citations/${seeded.citation_id}/source`,
    `/v1/library/items/${seeded.item_id}`,
  ]) {
    const answer = await fetch(`${API}${path}`, {
      headers: { Authorization: `Bearer ${other.accessToken}` },
    });
    expect(answer.status, path).toBe(404);
  }
});
