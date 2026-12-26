import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import icon from "../../../../public/favicon.svg?no-inline";

/**
 * The review of the new Home, "Still up?", in both languages. Like the review page beside it
 * (preview.tsx), it exists on the development server only: a production build compiles it out, and no page
 * links to it.
 */
export const Route = createFileRoute("/{-$locale}/preview_/home")({
  codeSplitGroupings: [],
  // The owl in the browser's tab, as the app has it.
  head: () => ({ links: [{ rel: "icon", type: "image/svg+xml", href: icon }] }),
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("../../preview/HomeReview"), "HomeReview")
    : () => null,
});
