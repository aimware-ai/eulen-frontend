import { createFileRoute } from "@tanstack/react-router";
import { NewSetScreen } from "../features/cards/NewSetScreen";
import { validateNewSetSearch } from "../features/cards/search";

/** Making a set (29-flashcards.md §4.3): where it is made from is in the address (A §4). */
export const Route = createFileRoute("/_app/cards/new")({
  validateSearch: validateNewSetSearch,
  component: function NewSet() {
    const search = Route.useSearch();
    return (
      <NewSetScreen
        key={`${search.from ?? ""}:${search.id ?? ""}:${search.course ?? ""}:${search.start ?? ""}:${search.page_from ?? ""}-${search.page_to ?? ""}`}
        search={search}
      />
    );
  },
});
