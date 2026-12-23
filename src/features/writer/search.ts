import { lazySchema, z } from "../../lib/api/zod";

/** What the documents' address holds (32-writer.md §4.1): the search and the course. */
export interface WriterSearch {
  q?: string;
  course?: string;
}

const text = lazySchema(() => z.string().trim().min(1).max(200));
const id = lazySchema(() => z.uuid());

/** The list's search, checked key by key: a malformed value is dropped rather than failing the page. */
export function validateWriterSearch(search: Record<string, unknown>): WriterSearch {
  const q = text().safeParse(search["q"]);
  const course = id().safeParse(search["course"]);
  return {
    ...(q.success ? { q: q.data } : {}),
    ...(course.success ? { course: course.data } : {}),
  };
}
