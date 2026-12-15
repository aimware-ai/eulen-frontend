import { lazySchema, z } from "../../lib/api/zod";
import { isTaskKind } from "./kinds";
import type { NewTaskSearch } from "./TaskFormScreen";

const id = lazySchema(() => z.uuid());

/** `/tasks/new`'s address, checked key by key: a malformed value is dropped rather than failing the page. */
export function validateNewTaskSearch(search: Record<string, unknown>): NewTaskSearch {
  const kind = search["type"];
  const thread = id().safeParse(search["thread"]);
  return {
    ...(typeof kind === "string" && isTaskKind(kind) ? { type: kind } : {}),
    ...(thread.success ? { thread: thread.data } : {}),
  };
}
