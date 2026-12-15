import { createFileRoute } from "@tanstack/react-router";
import { AttemptScreen } from "../features/cards/AttemptScreen";

/** One past session, card by card (29-flashcards.md §4.6). */
export const Route = createFileRoute("/_app/cards/$setId/attempts/$attemptId")({
  component: function Attempt() {
    const { setId, attemptId } = Route.useParams();
    return <AttemptScreen key={attemptId} setId={setId} attemptId={attemptId} />;
  },
});
