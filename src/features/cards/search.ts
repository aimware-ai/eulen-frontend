import { lazySchema, z } from "../../lib/api/zod";
import type { SetKind } from "./api";
import type { StudyScope } from "./StudyScreen";

/**
 * What Flashcards' addresses hold (28-flashcards-architecture.md §4), each checked key by key: a malformed
 * or stale value is dropped rather than failing the page, and anything else in the address is left out.
 */

const id = lazySchema(() => z.uuid());
const page = lazySchema(() => z.coerce.number().int().positive());

/** `/cards/new`: where a set is made from, so the Library and an answer can link straight to it. */
export interface NewSetSearch {
  from?: "library_item" | "message" | "document";
  id?: string;
  kind?: SetKind;
  /** Only these pages of the file: a section of it, from the reader's contents. */
  page_from?: number;
  page_to?: number;
  /** The set's title to start with: the section's. */
  title?: string;
  /** The course the new set is filed under (46-courses.md §4.3). */
  course?: string;
  /** Opened from "Write three things you remember" (46-courses.md §7): the Write tab, three rows. */
  start?: "remember";
}

export function validateNewSetSearch(search: Record<string, unknown>): NewSetSearch {
  const from = z.enum(["library_item", "message", "document"]).safeParse(search["from"]);
  const source = id().safeParse(search["id"]);
  const kind = z.enum(["flashcards", "quiz", "terms"]).safeParse(search["kind"]);
  const course = id().safeParse(search["course"]);
  const start = z.literal("remember").safeParse(search["start"]);
  const first = page().safeParse(search["page_from"]);
  const last = page().safeParse(search["page_to"]);
  // A title that is all digits is read from the address as a number.
  const title = z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .pipe(z.string().min(1))
    .safeParse(search["title"]);
  // Pages are a file's, both ends together and in order: anything else is the whole file.
  const pages =
    from.success &&
    from.data === "library_item" &&
    source.success &&
    first.success &&
    last.success &&
    first.data <= last.data;
  return {
    // A source is its kind and its id together; one without the other names nothing.
    ...(from.success && source.success ? { from: from.data, id: source.data } : {}),
    ...(pages ? { page_from: first.data, page_to: last.data } : {}),
    ...(kind.success ? { kind: kind.data } : {}),
    ...(title.success ? { title: title.data } : {}),
    ...(course.success ? { course: course.data } : {}),
    ...(start.success ? { start: start.data } : {}),
  };
}

/** `/cards/review`: with a course, only the due cards of the sets filed under it (46-courses.md §4.3). */
export interface ReviewSearch {
  course?: string;
  /** An exam of that course: the cards to go through before it, due yet or not (46-courses.md §4.5). */
  exam?: string;
  /** The cards last answered wrong, whenever each is next due, instead of those due now. */
  missed?: true;
  /** One session across everything there is to study now (46-courses.md §6). */
  session?: true;
}

const isSet = (value: unknown) => ["1", 1, "true", true].some((yes) => yes === value);

export function validateReviewSearch(search: Record<string, unknown>): ReviewSearch {
  const course = id().safeParse(search["course"]);
  const exam = id().safeParse(search["exam"]);
  if (isSet(search["session"])) return { session: true };
  if (isSet(search["missed"])) {
    return { ...(course.success ? { course: course.data } : {}), missed: true };
  }
  if (!course.success) return {};
  return { course: course.data, ...(exam.success ? { exam: exam.data } : {}) };
}

/** `/cards/$setId/study`: which cards a session covers; a retake names the session it retakes. */
export interface StudySearch {
  scope: StudyScope;
  attempt?: string;
}

export function validateStudySearch(search: Record<string, unknown>): StudySearch {
  const scope = z.enum(["all", "due", "retake"]).safeParse(search["scope"]);
  const attempt = id().safeParse(search["attempt"]);
  // A retake without the session it retakes is the whole set.
  if (scope.success && scope.data === "retake") {
    return attempt.success ? { scope: "retake", attempt: attempt.data } : { scope: "all" };
  }
  return { scope: scope.success ? scope.data : "all" };
}
