import { useParams, useRouterState, useSearch } from "@tanstack/react-router";
import { lazySchema, z } from "../../lib/api/zod";

/**
 * What the address holds in Chat (19-workspace-architecture.md §5): the thread in the path, and in the
 * search the branch shown (the id of a message on it, absent for the thread's present) and the source
 * open beside the conversation (a citation's id).
 */
export interface ThreadSearch {
  branch?: string;
  source?: string;
  /** A message to open the conversation at, instead of its latest: where a search found it. */
  at?: string;
}

const id = lazySchema(() => z.uuid());

/**
 * The thread route's search, checked key by key: a malformed or stale value is dropped rather than
 * failing the page (§5), and anything else in the address is left out.
 */
export function validateThreadSearch(search: Record<string, unknown>): ThreadSearch {
  const branch = id().safeParse(search["branch"]);
  const source = id().safeParse(search["source"]);
  const at = id().safeParse(search["at"]);
  return {
    ...(branch.success ? { branch: branch.data } : {}),
    ...(source.success ? { source: source.data } : {}),
    ...(at.success ? { at: at.data } : {}),
  };
}

/**
 * The new chat's search: a course page's "Ask about this course" names its course (46-courses.md §4.4),
 * and a lecturer's "Write an exam" also asks for the words that start one.
 */
export interface NewChatSearch {
  course?: string;
  start?: "exam";
}

export function validateNewChatSearch(search: Record<string, unknown>): NewChatSearch {
  const course = id().safeParse(search["course"]);
  if (!course.success) return {};
  return search["start"] === "exam"
    ? { course: course.data, start: "exam" }
    : { course: course.data };
}

/** A page of the workspace that is not Chat, by its address. */
export type WorkspacePage =
  | "settings"
  | "plans"
  | "plan"
  | "billing"
  | "groups"
  | "library"
  | "courses"
  | "cards"
  | "notifications"
  | "search"
  | "archived"
  | "tasks"
  | "institution"
  | "activate"
  | "reader"
  | "dashboard"
  | "writer";

const PAGES: Readonly<Record<string, WorkspacePage>> = {
  "/settings": "settings",
  "/plans": "plans",
  "/plan": "plan",
  "/billing/return": "billing",
  "/notifications": "notifications",
  "/search": "search",
  "/archived": "archived",
  "/institution": "institution",
  "/activate": "activate",
  "/dashboard": "dashboard",
};

/**
 * The pages that own every address under their own: study groups (the list, a group, joining one), the
 * Library (its list, an item, the import, and its files in the reader), Courses (the student's and a
 * course's page, 46-courses.md §4), Flashcards (the sets, a set,
 * making one, studying, a past session), tasks (the list, a task, setting
 * one up and changing it) and the reader for a conversation's attachments (34-reader-architecture.md §3).
 */
const SECTIONS: readonly (readonly [prefix: string, page: WorkspacePage])[] = [
  ["/groups", "groups"],
  ["/library", "library"],
  ["/read/library", "library"],
  ["/courses", "courses"],
  ["/read/attachment", "reader"],
  ["/cards", "cards"],
  ["/tasks", "tasks"],
  ["/writer", "writer"],
];

/** The page an address belongs to: exactly one of `PAGES`, or under one of `SECTIONS`. */
export function pageOf(pathname: string): WorkspacePage | null {
  const exact = PAGES[pathname];
  if (exact !== undefined) return exact;
  for (const [prefix, page] of SECTIONS) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return page;
  }
  return null;
}

/** Where the workspace is: the open thread and its search, a page such as Settings, or the new chat. */
export interface WorkspacePlace {
  /** The thread on screen, or null on the new chat and the other pages. */
  threadId: string | null;
  branch: string | null;
  source: string | null;
  /** The message to open the conversation at (`?at=`), or null for its latest. */
  at: string | null;
  /** The page on screen when it is not Chat, or null in Chat. */
  page: WorkspacePage | null;
  /** The study group on screen (`/groups/$groupId`, 24-study-groups.md §3), or null. */
  groupId: string | null;
  /** The Writer's document on screen (`/writer/$documentId`), or null. */
  documentId: string | null;
}

export function useWorkspacePlace(): WorkspacePlace {
  const params: { threadId?: string; groupId?: string; documentId?: string } = useParams({
    strict: false,
  });
  const search: ThreadSearch = useSearch({ strict: false });
  const page = useRouterState({ select: (state) => pageOf(state.location.pathname) });
  const threadId = params.threadId ?? null;
  return {
    threadId,
    branch: threadId === null ? null : (search.branch ?? null),
    source: threadId === null ? null : (search.source ?? null),
    at: threadId === null ? null : (search.at ?? null),
    page,
    groupId: params.groupId ?? null,
    documentId: page === "writer" ? (params.documentId ?? null) : null,
  };
}
