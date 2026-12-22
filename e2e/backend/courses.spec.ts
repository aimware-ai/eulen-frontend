/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { API, apiGet, newStudent, onPlan, readablePdf, type Session } from "./backend";

/**
 * A course's page (46-courses.md §4.3) against a real eulen-backend: its next step from new cards to the
 * page last read, a file put in a second course and a card set moved to another, the courses being worked in,
 * the free answer said to be used before anything is tried, and an exam's several preparation runs.
 */

const LECTURE = fileURLToPath(new URL("../fixtures/reader/lecture.pdf", import.meta.url));
const TITLE = "Lecture 4.pdf";
const QUOTE =
  "The efficiency of a Carnot engine depends only on the temperatures of its two reservoirs.";

const courseSchema = z.object({ id: z.uuid(), name_en: z.string() });
const filedSchema = z.object({ id: z.uuid(), course_id: z.uuid().nullable() });
const fileSchema = z.object({ course_ids: z.array(z.uuid()) });

async function openApp(page: Page, session: Session, path: string): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

async function send(session: Session, method: string, path: string, body: unknown) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.ok, await response.clone().text()).toBe(true);
  return (await response.json()) as unknown;
}

/** Two courses of the catalogue whose names cannot be taken for each other. */
async function twoCourses(session: Session) {
  const found = z.array(courseSchema).parse(await apiGet(session, "/v1/courses?q=biology"));
  const [first] = found;
  const second = found.find(
    ({ name_en: name }) =>
      first !== undefined && !name.includes(first.name_en) && !first.name_en.includes(name),
  );
  if (first === undefined || second === undefined) {
    throw new Error("The catalogue holds too few biology courses for this test.");
  }
  return [first, second] as const;
}

const aSet = async (session: Session, title: string, course: string) =>
  filedSchema.parse(
    await send(session, "POST", "/v1/card-sets", {
      title,
      kind: "flashcards",
      course_id: course,
      cards: [{ kind: "flashcard", prompt: "What makes ATP?", answer: "Mitochondria" }],
    }),
  );

const courseOf = async (session: Session, path: string) =>
  filedSchema.parse(await apiGet(session, path)).course_id;

const coursesOf = async (session: Session, path: string) =>
  fileSchema.parse(await apiGet(session, path)).course_ids;

/** From the open menu to `course`, which is among those being worked in. */
async function choose(
  page: Page,
  course: string,
  { item, confirm }: { item: string; confirm: string },
): Promise<void> {
  await page.getByRole("menuitem", { name: item }).click();
  const picker = page.getByRole("dialog", { name: /^Choose a course for/ });
  await picker
    .getByRole("group", { name: "Courses you’re working in" })
    .getByRole("radio", { name: course })
    .click();
  await picker.getByRole("button", { name: confirm }).click();
  await expect(picker).toBeHidden();
}

test("a course says what is next, and its files can be in another one too", async ({
  page,
  browserName,
}) => {
  test.setTimeout(test.info().timeout * (browserName === "chromium" ? 2 : 3));
  await guardFirefoxAriaReflection(page, browserName);
  const student = await newStudent();
  const [course, other] = await twoCourses(student);
  const { item_id: file } = await readablePdf(student, LECTURE, TITLE, QUOTE);
  const item = `/v1/library/items/${file}`;
  await send(student, "PUT", `${item}/courses/${course.id}`, undefined);
  await send(student, "PUT", `${item}/position`, {
    page: 3,
    read_at: new Date().toISOString(),
  });
  const set = await aSet(student, "Cells", course.id);
  // The other course is one they work in too, so it is offered without a search.
  await aSet(student, "Optics", other.id);

  await openApp(page, student, "/courses");
  const working = page.getByRole("region", { name: "Courses you’re working in" });
  await expect(working.getByRole("link", { name: other.name_en })).toBeVisible();
  await working.getByRole("link", { name: course.name_en }).click();
  await expect(page).toHaveURL(new RegExp(`/courses/${course.id}$`));

  // Cards never studied come before the page last read; once studied, reading is next.
  const next = page.getByRole("region", { name: "Next step" });
  await expect(next.getByText("1 card not studied yet")).toBeVisible();
  await expect(next.getByRole("link", { name: "Start studying" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
  const [card] = z
    .array(z.object({ id: z.uuid() }))
    .parse(await apiGet(student, `/v1/card-sets/${set.id}/cards`));
  await send(student, "POST", `/v1/card-sets/${set.id}/attempts`, {
    results: [{ card_id: card?.id, correct: true }],
  });
  await page.reload();
  await expect(next.getByText(/^Continue .*Lecture 4\.pdf.* from page 3$/)).toBeVisible();
  await expect(next.getByRole("link", { name: "Continue reading" })).toHaveAttribute(
    "href",
    `/read/library/${file}?page=3`,
  );

  await page.getByRole("button", { name: /^More for .*Lecture 4\.pdf/ }).click();
  await choose(page, other.name_en, { item: "Add to a course", confirm: "Add" });
  await expect.poll(() => coursesOf(student, item)).toEqual([course.id, other.id]);
  // The notice names the course it was added to, and Undo takes it out of that one only.
  const added = page.getByRole("dialog", { name: /^Added / });
  await expect(added).toContainText(other.name_en);
  await added.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => coursesOf(student, item)).toEqual([course.id]);

  // Taken out of the course, the file is still in the Library.
  await page.getByRole("button", { name: /^More for .*Lecture 4\.pdf/ }).click();
  await page.getByRole("menuitem", { name: "Take out of the course" }).click();
  await expect.poll(() => coursesOf(student, item)).toEqual([]);
  await page.goto("/library");
  await expect(page.getByText(TITLE).first()).toBeVisible();
});

// Its own student: one account's page loads here and above would pass the backend's requests a minute.
test("a card set moves to another course from its own page", async ({ page }) => {
  const student = await newStudent();
  const [course, other] = await twoCourses(student);
  const set = await aSet(student, "Cells", course.id);
  await aSet(student, "Optics", other.id);
  await openApp(page, student, `/cards/${set.id}`);
  await page.getByRole("button", { name: /^More for .*Cells/ }).click();
  await choose(page, other.name_en, { item: "Move to another course", confirm: "Move" });
  await expect.poll(() => courseOf(student, `/v1/card-sets/${set.id}`)).toBe(other.id);
});

test("once the free answer is used, a course says so before anything is asked or added", async ({
  page,
}) => {
  const student = await newStudent();
  const [course] = await twoCourses(student);
  await openApp(page, student, "/");
  const composer = page.getByRole("textbox", { name: "Message" });
  await composer.fill(`The free answer (${randomUUID()})`);
  await composer.press("Enter");
  await expect
    .poll(
      async () =>
        z
          .object({ free_allowance: z.object({ session_used: z.boolean() }).nullable() })
          .parse(await apiGet(student, "/v1/usage")).free_allowance?.session_used,
      { timeout: 30_000 },
    )
    .toBe(true);

  await page.goto(`/courses/${course.id}`);
  await expect(page.getByText(/^You’ve used your free answer\./)).toBeVisible();
  await expect(page.getByRole("link", { name: "See plans" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose files" })).toBeDisabled();
});

test("a preparation set a week ahead runs three times before the exam", async ({ page }) => {
  const student = await newStudent();
  onPlan(student, "max");
  const [course] = await twoCourses(student);
  const task = z.object({ id: z.uuid(), upcoming_runs: z.array(z.string()) }).parse(
    await send(student, "POST", "/v1/tasks", {
      kind: "deadline_prep",
      instruction: "The midterm",
      schedule_kind: "deadline",
      deadline_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
      timezone: "UTC",
      course_id: course.id,
    }),
  );
  expect(task.upcoming_runs).toHaveLength(3);
  await openApp(page, student, `/tasks/${task.id}`);
  await expect(page.getByText("Upcoming runs")).toBeVisible();
});
