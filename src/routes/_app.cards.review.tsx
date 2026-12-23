import { createFileRoute } from "@tanstack/react-router";
import { validateReviewSearch } from "../features/cards/search";
import { DueReviewScreen } from "../features/cards/StudyScreen";

/**
 * A session over every due card, interleaved across sets (28-flashcards-architecture.md §3, F9); with
 * `?course=`, over one course's sets (46-courses.md §4.3), and with
 * `&exam=`, over what to go through before that exam (§4.5). `?missed=true` is over the cards last
 * answered wrong instead, and `?session=true` over all of these together (§6).
 */
export const Route = createFileRoute("/_app/cards/review")({
  validateSearch: validateReviewSearch,
  component: function DueReview() {
    const search = Route.useSearch();
    return (
      <DueReviewScreen
        course={search.course ?? null}
        exam={search.exam ?? null}
        missed={search.missed === true}
        session={search.session === true}
      />
    );
  },
});
