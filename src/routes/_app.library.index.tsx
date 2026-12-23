import { createFileRoute } from "@tanstack/react-router";
import { LibraryScreen } from "../features/library/LibraryScreen";
import { validateLibrarySearch } from "../features/library/search";

/** The Library's list: the search, the kind, the tag and the course are in the address (A §4). */
export const Route = createFileRoute("/_app/library/")({
  validateSearch: validateLibrarySearch,
  component: LibraryScreen,
});
