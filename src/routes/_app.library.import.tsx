import { createFileRoute } from "@tanstack/react-router";
import { LibraryImportScreen } from "../features/library/LibraryImportScreen";
import { validateImportSearch } from "../features/library/search";

/**
 * Importing references (26-library.md §4.4). A reference manager's sign-in comes back here, its result
 * in the address, read once and then taken out of it (A §7.3).
 */
export const Route = createFileRoute("/_app/library/import")({
  validateSearch: validateImportSearch,
  component: LibraryImportScreen,
});
