import { createFileRoute } from "@tanstack/react-router";
import { validateThreadSearch } from "../features/chat/routing";

/**
 * One thread, drawn by the Chat layout (`_app._chat.tsx`). Its search holds the branch shown and the
 * source open beside it (19-workspace-architecture.md §5).
 */
export const Route = createFileRoute("/_app/_chat/chat/$threadId")({
  validateSearch: validateThreadSearch,
});
