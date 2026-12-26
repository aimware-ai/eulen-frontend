import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

/**
 * The review of the page an address with no page shows (docs/design/45-site-not-found.md), in both
 * languages, for the founders to review before it is served with the 404. Like the review page
 * (preview.tsx), it exists on the development server only: a production build compiles it out, and no
 * page links to it.
 */
export const Route = createFileRoute("/{-$locale}/preview_/not-found")({
  codeSplitGroupings: [],
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("../../preview/NotFoundReview"), "NotFoundReview")
    : () => null,
});
