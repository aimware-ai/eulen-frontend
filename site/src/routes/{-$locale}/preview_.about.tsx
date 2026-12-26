import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

/**
 * The review of About (docs/design/48-site-about.md), in both languages, for the founders to review
 * before it has its own address. Like the review page (preview.tsx), it exists on the development server
 * only: a production build compiles it out, and no page links to it.
 */
export const Route = createFileRoute("/{-$locale}/preview_/about")({
  codeSplitGroupings: [],
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("../../preview/AboutReview"), "AboutReview")
    : () => null,
});
