import { lazySchema, z } from "../../lib/api/zod";
import { isTaskKind } from "./kinds";
import type { NewTaskSearch } from "./TaskFormScreen";

const id = lazySchema(() => z.uuid());
const day = lazySchema(() => z.iso.date());
const clock = lazySchema(() => z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/));

/** `/tasks/new`'s address, checked key by key: a malformed value is dropped rather than failing the page. */
export function validateNewTaskSearch(search: Record<string, unknown>): NewTaskSearch {
  const kind = search["type"];
  const thread = id().safeParse(search["thread"]);
  const course = id().safeParse(search["course"]);
  // A course is prepared for: it fixes the kind, whatever `type` says.
  if (course.success) {
    const date = day().safeParse(search["date"]);
    const time = clock().safeParse(search["time"]);
    return {
      type: "deadline_prep",
      course: course.data,
      ...(date.success ? { date: date.data } : {}),
      ...(date.success && time.success ? { time: time.data } : {}),
    };
  }
  return {
    ...(typeof kind === "string" && isTaskKind(kind) ? { type: kind } : {}),
    ...(thread.success ? { thread: thread.data } : {}),
  };
}
