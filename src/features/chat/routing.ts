import { useParams, useRouterState, useSearch } from "@tanstack/react-router";
import { z } from "../../lib/api/zod";

/**
 * What the address holds in Chat (19-workspace-architecture.md §5): the thread in the path, and in the
 * search the branch shown (the id of a message on it, absent for the thread's present) and the source
 * open beside the conversation (a citation's id).
 */
export interface ThreadSearch {
  branch?: string;
  source?: string;
}

const id = z.uuid();

/**
 * The thread route's search, checked key by key: a malformed or stale value is dropped rather than
 * failing the page (§5), and anything else in the address is left out.
 */
export function validateThreadSearch(search: Record<string, unknown>): ThreadSearch {
  const branch = id.safeParse(search["branch"]);
  const source = id.safeParse(search["source"]);
  return {
    ...(branch.success ? { branch: branch.data } : {}),
    ...(source.success ? { source: source.data } : {}),
  };
}

/** Where the workspace is: the open thread and its search, Settings, or the new chat. */
export interface WorkspacePlace {
  /** The thread on screen, or null on the new chat and Settings. */
  threadId: string | null;
  branch: string | null;
  source: string | null;
  settings: boolean;
}

export function useWorkspacePlace(): WorkspacePlace {
  const params: { threadId?: string } = useParams({ strict: false });
  const search: ThreadSearch = useSearch({ strict: false });
  const settings = useRouterState({ select: (state) => state.location.pathname === "/settings" });
  const threadId = params.threadId ?? null;
  return {
    threadId,
    branch: threadId === null ? null : (search.branch ?? null),
    source: threadId === null ? null : (search.source ?? null),
    settings,
  };
}
