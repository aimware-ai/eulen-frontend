import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The review of Privacy and security (docs/design/53-site-privacy-and-security.md), in both languages,
 * for the founders to review before it has its own address. Like the review page (preview.tsx), it exists
 * on the development server only: a production build compiles it out, and no page links to it.
 */
const PrivacyReview = import.meta.env.DEV
  ? lazy(async () => ({
      default: (await import("../../preview/PrivacyReview")).PrivacyReview,
    }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview_/privacy-and-security")({
  component: () => (PrivacyReview ? <PrivacyReview /> : null),
});
