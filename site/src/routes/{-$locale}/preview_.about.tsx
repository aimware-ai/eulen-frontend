import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The review of About (docs/design/48-site-about.md), in both languages, for the founders to review
 * before it has its own address. Like the review page (preview.tsx), it exists on the development server
 * only: a production build compiles it out, and no page links to it.
 */
const AboutReview = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("../../preview/AboutReview")).AboutReview }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview_/about")({
  component: () => (AboutReview ? <AboutReview /> : null),
});
