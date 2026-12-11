import { createFileRoute } from "@tanstack/react-router";
import { DocumentScreen } from "../features/writer/DocumentScreen";

/** One document, written with Eulen beside it (32-writer.md §4.2). */
export const Route = createFileRoute("/_app/writer/$documentId")({
  component: function Document() {
    const { documentId } = Route.useParams();
    return <DocumentScreen key={documentId} documentId={documentId} />;
  },
});
