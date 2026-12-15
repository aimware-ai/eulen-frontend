import { createFileRoute } from "@tanstack/react-router";
import { ReaderScreen } from "../features/reader/ReaderScreen";
import { validateReaderSearch } from "../features/reader/search";

/** A file attached in a conversation, in the reader (34-reader-architecture.md §3). */
export const Route = createFileRoute("/_app/read/attachment/$attachmentId")({
  validateSearch: validateReaderSearch,
  component: AttachmentReader,
});

function AttachmentReader() {
  return <ReaderScreen kind="attachment" />;
}
