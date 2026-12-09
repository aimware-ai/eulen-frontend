import { createFileRoute } from "@tanstack/react-router";
import { ArchivedScreen } from "../features/history/ArchivedScreen";

/** The archived conversations (20-chat.md §15), to open or bring back to the list. */
export const Route = createFileRoute("/_app/archived")({
  component: ArchivedScreen,
});
