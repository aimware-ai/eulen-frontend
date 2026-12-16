import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * One document in the proposed document workspace (37-writer-document-workspace.md), for the founders'
 * review. Like the design playground, it exists in the development server and in `--mode
 * design-preview` builds only: a production build compiles it out, and this address then leads to the
 * document's approved screen.
 */
const DocumentStudio =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({
        default: (await import("../features/writer/studio/DocumentStudio")).DocumentStudio,
      }))
    : null;

export const Route = createFileRoute("/_app/proposed/writer/$documentId")({
  beforeLoad: ({ params }) => {
    if (DocumentStudio === null) {
      // TanStack Router's redirects are thrown by design.
      // oxlint-disable-next-line typescript/only-throw-error
      throw redirect({ to: "/writer/$documentId", params, replace: true });
    }
  },
  component: function ProposedDocument() {
    const { documentId } = Route.useParams();
    return DocumentStudio ? <DocumentStudio key={documentId} documentId={documentId} /> : null;
  },
});
