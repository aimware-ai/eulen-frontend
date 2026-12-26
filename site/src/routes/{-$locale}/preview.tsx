import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

/**
 * The site's design review page (docs/design/39-site-hero-and-footer.md): the hero and the footer as
 * built, in both languages, for the founders to review before the site's pages exist. It exists on the
 * development server only; a production build compiles it out with its code and styles, and no page
 * links to it, so it is never pre-rendered or served.
 *
 * The router waits for a route's own component before it takes the page over, so the page's styles are
 * there by then. Split into a file of its own, as routes are by default, that component would be a wrapper
 * alone: the page would lose the server's styles, stand bare for a moment and arrive a second time.
 */
export const Route = createFileRoute("/{-$locale}/preview")({
  codeSplitGroupings: [],
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("../../preview/ReviewPage"), "ReviewPage")
    : () => null,
});
