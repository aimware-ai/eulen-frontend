import { lazySchema, z } from "../../lib/api/zod";

/** What `/council`'s address holds: the conversation sent with the question (K4), when one is named. */
export interface CouncilSearch {
  thread?: string;
}

const id = lazySchema(() => z.uuid());

/** Checked key by key: a malformed value is dropped rather than failing the page. */
export function validateCouncilSearch(search: Record<string, unknown>): CouncilSearch {
  const thread = id().safeParse(search["thread"]);
  return thread.success ? { thread: thread.data } : {};
}
