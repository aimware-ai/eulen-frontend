import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The review of Institutions (docs/design/47-site-institutions.md), in both languages, for the founders
 * to review before it has its own address. Like the review page (preview.tsx), it exists on the
 * development server only: a production build compiles it out, and no page links to it.
 */
const InstitutionsReview = import.meta.env.DEV
  ? lazy(async () => ({
      default: (await import("../../preview/InstitutionsReview")).InstitutionsReview,
    }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview_/institutions")({
  component: () => (InstitutionsReview ? <InstitutionsReview /> : null),
});
