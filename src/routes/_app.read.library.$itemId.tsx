import { createFileRoute } from "@tanstack/react-router";
import { ReaderScreen } from "../features/reader/ReaderScreen";
import { validateReaderSearch } from "../features/reader/search";

/** A Library file in the reader (34-reader-architecture.md §3): `?page=` and `?citation=`. */
export const Route = createFileRoute("/_app/read/library/$itemId")({
  validateSearch: validateReaderSearch,
  component: LibraryReader,
});

function LibraryReader() {
  return <ReaderScreen kind="library" />;
}
