import { createFileRoute } from "@tanstack/react-router";
import { SetStudyScreen } from "../features/cards/StudyScreen";
import { validateStudySearch } from "../features/cards/search";

/** A session over one set: all of it, its due cards, or a past session's missed ones (A §4, §8). */
export const Route = createFileRoute("/_app/cards/$setId/study")({
  validateSearch: validateStudySearch,
  component: function Study() {
    const { setId } = Route.useParams();
    const { scope, attempt } = Route.useSearch();
    return <SetStudyScreen setId={setId} scope={scope} attempt={attempt ?? null} />;
  },
});
