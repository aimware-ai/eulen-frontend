import { createFileRoute } from "@tanstack/react-router";
import { SetScreen } from "../features/cards/SetScreen";

/** One set: its cards and when each is due, Study, its history, export and delete (29-flashcards.md §4.2). */
export const Route = createFileRoute("/_app/cards/$setId/")({
  component: function Set() {
    const { setId } = Route.useParams();
    return <SetScreen key={setId} setId={setId} />;
  },
});
