import { createFileRoute } from "@tanstack/react-router";
import { LibraryItemScreen } from "../features/library/LibraryItemScreen";
import { validateItemSearch } from "../features/library/search";

/** One item of the Library (26-library.md §4.3); `t` opens a recording at that second. */
export const Route = createFileRoute("/_app/library/$itemId")({
  validateSearch: validateItemSearch,
  component: LibraryItemScreen,
});
