import { createFileRoute } from "@tanstack/react-router";

/** Each language's front page. Home is built at `/preview` and moves here once the founders approve it. */
export const Route = createFileRoute("/{-$locale}/")({});
