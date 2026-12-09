import { createFileRoute } from "@tanstack/react-router";
import { SessionScreen } from "../features/council/SessionScreen";

/** One Council deliberation (28-council-and-tasks.md §5.2). */
export const Route = createFileRoute("/_app/council/$sessionId")({
  component: function Session() {
    const { sessionId } = Route.useParams();
    return <SessionScreen key={sessionId} sessionId={sessionId} />;
  },
});
