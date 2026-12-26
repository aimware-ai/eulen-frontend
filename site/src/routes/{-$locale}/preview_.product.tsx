import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The review of Product (docs/design/52-site-product.md), in both languages, for the founders to review
 * before it has its own address. Like the review page (preview.tsx), it exists on the development server
 * only: a production build compiles it out, and no page links to it.
 */
const ProductReview = import.meta.env.DEV
  ? lazy(async () => ({
      default: (await import("../../preview/ProductReview")).ProductReview,
    }))
  : null;

export const Route = createFileRoute("/{-$locale}/preview_/product")({
  component: () => (ProductReview ? <ProductReview /> : null),
});
