import { createFileRoute } from "@tanstack/react-router";
import { LibraryItemScreen } from "../features/library/LibraryItemScreen";

/** One item of the Library (26-library.md §4.3). */
export const Route = createFileRoute("/_app/library/$itemId")({
  component: LibraryItemScreen,
});
