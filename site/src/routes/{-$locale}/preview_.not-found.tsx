import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The review of the page an address with no page shows (docs/design/45-site-not-found.md), in both
 * languages, for the founders to review before it is served with the 404. Like the review page
 * (preview.tsx), it exists on the development server only: a production build compiles it out, and no
 * page links to it.
 */
const NotFoundReview = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("../../preview/NotFoundReview")).NotFoundReview }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview_/not-found")({
  component: () => (NotFoundReview ? <NotFoundReview /> : null),
});
