import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The site's design review page (docs/design/39-site-hero-and-footer.md): the hero and the footer as
 * built, in both languages, for the founders to review before the site's pages exist. It exists on the
 * development server only; a production build compiles it out with its code and styles, and no page
 * links to it, so it is never pre-rendered or served.
 */
const ReviewPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("../../preview/ReviewPage")).ReviewPage }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview")({
  component: () => (ReviewPage ? <ReviewPage /> : null),
});
