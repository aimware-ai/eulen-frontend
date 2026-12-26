import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

/**
 * The review of Pricing (docs/design/50-site-pricing.md), in both languages, for the founders to review
 * before it has its own address. Like the review page (preview.tsx), it exists on the development server
 * only: a production build compiles it out, and no page links to it.
 */
export const Route = createFileRoute("/{-$locale}/preview_/pricing")({
  codeSplitGroupings: [],
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("../../preview/PricingReview"), "PricingReview")
    : () => null,
});
