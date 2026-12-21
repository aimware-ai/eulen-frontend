import { lazySchema, z } from "../../lib/api/zod";
import { isTaskKind } from "./kinds";
import type { NewTaskSearch } from "./TaskFormScreen";

const id = lazySchema(() => z.uuid());

/** `/tasks/new`'s address, checked key by key: a malformed value is dropped rather than failing the page. */
export function validateNewTaskSearch(search: Record<string, unknown>): NewTaskSearch {
  const kind = search["type"];
  const thread = id().safeParse(search["thread"]);
  const course = id().safeParse(search["course"]);
  // A course is prepared for: it fixes the kind, whatever `type` says.
  if (course.success) return { type: "deadline_prep", course: course.data };
  return {
    ...(typeof kind === "string" && isTaskKind(kind) ? { type: kind } : {}),
    ...(thread.success ? { thread: thread.data } : {}),
  };
}
