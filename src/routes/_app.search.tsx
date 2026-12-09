import { createFileRoute } from "@tanstack/react-router";
import { SearchScreen } from "../features/history/SearchScreen";
import { validateHistorySearch } from "../features/history/search";

/** Searching conversations (20-chat.md §15): the words searched for are in the address (`?q=`). */
export const Route = createFileRoute("/_app/search")({
  validateSearch: validateHistorySearch,
  component: SearchScreen,
});
