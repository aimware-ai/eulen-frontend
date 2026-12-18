import { createFileRoute } from "@tanstack/react-router";

/** Each language's front page. Its content waits for the site's design direction (CLAUDE.md §4.1). */
export const Route = createFileRoute("/{-$locale}/")({});
