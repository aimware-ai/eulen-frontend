import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The way into the proposed document workspace (37-writer-document-workspace.md §9): the student's
 * documents, each opening in it. Design-preview builds and the development server only; a production
 * build compiles it out, and this address then leads to the Writer.
 */
const StudioIndex =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({
        default: (await import("../features/writer/studio/StudioIndex")).StudioIndex,
      }))
    : null;

export const Route = createFileRoute("/_app/proposed/writer/")({
  beforeLoad: () => {
    if (StudioIndex === null) {
      // TanStack Router's redirects are thrown by design.
      // oxlint-disable-next-line typescript/only-throw-error
      throw redirect({ to: "/writer", replace: true });
    }
  },
  component: () => (StudioIndex ? <StudioIndex /> : null),
});
