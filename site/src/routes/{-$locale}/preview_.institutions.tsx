import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

/**
 * The review of Institutions (docs/design/49-site-institutions.md), in both languages, for the founders
 * to review before it has its own address. Like the review page (preview.tsx), it exists on the
 * development server only: a production build compiles it out, and no page links to it.
 */
export const Route = createFileRoute("/{-$locale}/preview_/institutions")({
  codeSplitGroupings: [],
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("../../preview/InstitutionsReview"), "InstitutionsReview")
    : () => null,
});
