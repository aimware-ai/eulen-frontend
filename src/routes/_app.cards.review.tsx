import { createFileRoute } from "@tanstack/react-router";
import { DueReviewScreen } from "../features/cards/StudyScreen";

/** A session over every due card, interleaved across sets (28-flashcards-architecture.md §3, F9). */
export const Route = createFileRoute("/_app/cards/review")({
  component: DueReviewScreen,
});
