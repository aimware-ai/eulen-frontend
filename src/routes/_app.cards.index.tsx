import { createFileRoute } from "@tanstack/react-router";
import { CardsScreen } from "../features/cards/CardsScreen";

/** The student's sets, newest first, with what is due across them (29-flashcards.md §4.1). */
export const Route = createFileRoute("/_app/cards/")({
  component: CardsScreen,
});
