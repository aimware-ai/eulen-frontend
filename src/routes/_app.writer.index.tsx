import { createFileRoute } from "@tanstack/react-router";
import { validateWriterSearch } from "../features/writer/search";
import { WriterScreen } from "../features/writer/WriterScreen";

/** The student's documents, most recently edited first (32-writer.md §4.1): the search and the course are in
 * the address. */
export const Route = createFileRoute("/_app/writer/")({
  validateSearch: validateWriterSearch,
  component: WriterScreen,
});
