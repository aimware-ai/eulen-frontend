/// <reference lib="dom" />
import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { isolate } from "../../src/lib/i18n/isolate";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, onPlan, type Session } from "./backend";

/**
 * Exam dates (46-courses.md §4.5) against a real eulen-backend: saved on the free plan from the course's
 * page, its cards reviewed for it, downloaded for a calendar, removed; and on the Dashboard on Plus.
 */

const courseSchema = z.object({ id: z.uuid(), name_en: z.string() });
const examsSchema = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    on_date: z.string(),
    at_time: z.string().nullable(),
  }),
);

async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

async function post(session: Session, path: string, body: unknown): Promise<void> {
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  expect(response.status, await response.clone().text()).toBe(201);
}

/** Any course of the catalogue: search spans every university. */
async function aCourse(session: Session) {
  const [course] = z.array(courseSchema).parse(await apiGet(session, "/v1/courses?q=biology"));
  if (course === undefined) throw new Error("The catalogue holds no biology course.");
  return course;
}

/** The day `days` from now, in UTC, which the test browser and the account share. */
const dayAhead = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test("a free student saves an exam, reviews for it, takes it to a calendar and removes it", async ({
  page,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const course = await aCourse(student);
  await post(student, "/v1/card-sets", {
    title: "Cells",
    kind: "flashcards",
    course_id: course.id,
    cards: [{ kind: "flashcard", prompt: "What makes ATP?", answer: "Mitochondria" }],
  });
  await openApp(page, student, `/courses/${course.id}`);
  const part = page.getByRole("region", { name: "Exam dates" });
  await page.getByRole("button", { name: "Add an exam" }).click();
  const form = page.getByRole("dialog", { name: "Add an exam" });
  await form.getByRole("textbox", { name: "Exam" }).fill("Midterm");
  // Tomorrow, by keyboard: the calendar opens on today.
  await form.getByRole("button", { name: /^Date/ }).click();
  await page.locator("[role=grid] [tabindex='0']").first().press("ArrowRight");
  await page.keyboard.press("Enter");
  expect(await wcagViolations(page)).toEqual([]);
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
  await expect(part.getByText("tomorrow")).toBeVisible();
  // Close enough to prepare for, it is the course's next step.
  await expect(
    page.getByRole("region", { name: "Next step" }).getByText("Exam tomorrow"),
  ).toBeVisible();
  const [saved] = examsSchema.parse(await apiGet(student, "/v1/exams"));
  expect(saved).toMatchObject({ title: "Midterm", at_time: null });

  const download = page.waitForEvent("download");
  await part.getByRole("button", { name: "Add to calendar: Midterm" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("eulen-exams.ics");
  const calendar = await readFile(await file.path(), "utf8");
  expect(calendar).toContain("BEGIN:VEVENT");
  expect(calendar).toContain(`DTSTART;VALUE=DATE:${saved?.on_date.replaceAll("-", "")}`);

  await expect(part.getByText("You haven’t started 1 card.")).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  await part.getByRole("link", { name: "Review for this exam: Midterm" }).click();
  const review = page.getByRole("dialog", { name: "Cards for your exam" });
  await review.getByRole("button", { name: "No limit" }).click();
  await expect(page.getByText("What makes ATP?")).toBeVisible();

  await page.goto(`/courses/${course.id}`);
  await part.getByRole("button", { name: "Edit Midterm" }).click();
  await page
    .getByRole("dialog", { name: "Edit exam" })
    .getByRole("button", { name: "Remove exam" })
    .click();
  await expect(part.getByText(/Add this course’s exam/)).toBeVisible();
  expect(await apiGet(student, "/v1/exams")).toEqual([]);
});

test("a saved exam is coming up on a Plus student's Dashboard, and leads to its course", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  const course = await aCourse(student);
  await post(student, "/v1/exams", {
    title: "Final",
    course_id: course.id,
    on_date: dayAhead(9),
    timezone: "UTC",
  });
  await openApp(page, student, "/dashboard");
  const link = page.getByRole("link", { name: `: ${isolate("Final")}` });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", `/courses/${course.id}`);
});
