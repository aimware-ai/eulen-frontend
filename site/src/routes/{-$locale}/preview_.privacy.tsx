import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The review of the Privacy Policy (docs/design/54-site-legal-texts.md), in both languages, for the founders and
 * counsel to review before it has its own address. Like the review page (preview.tsx), it exists on the
 * development server only: a production build compiles it out, and no page links to it.
 */
const PrivacyPolicyReview = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("../../preview/LegalReview")).PrivacyPolicyReview }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview_/privacy")({
  component: () => (PrivacyPolicyReview ? <PrivacyPolicyReview /> : null),
});
