import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { NotFoundPage } from "../../pages/NotFoundPage";
import { notFoundTitle } from "../../pages/not-found-words";

/**
 * Every address with no page (docs/design/45-site-not-found.md §3). One of them, `/404`, is pre-rendered
 * in each language, and the server answers all of them with it and a 404 (router.tsx).
 */
export const Route = createFileRoute("/{-$locale}/$")({
  head: ({ params }) => ({ meta: [{ title: notFoundTitle(localeOf(params.locale) ?? "en") }] }),
  component: NotFoundPage,
});
