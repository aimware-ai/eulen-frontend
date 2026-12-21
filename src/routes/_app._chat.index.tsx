import { createFileRoute } from "@tanstack/react-router";
import { validateNewChatSearch } from "../features/chat/routing";

/**
 * A new chat: the composer, ready. Drawn by the Chat layout (`_app._chat.tsx`). `?course=` opens it with
 * that course chosen in the composer (46-courses.md §4.4).
 */
export const Route = createFileRoute("/_app/_chat/")({
  validateSearch: validateNewChatSearch,
});
