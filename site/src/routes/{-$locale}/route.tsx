import { createFileRoute, notFound } from "@tanstack/react-router";
import { localeOf } from "../../locales";

/** Every page's language segment: none for English, `ar` for Arabic; any other first segment is no page. */
export const Route = createFileRoute("/{-$locale}")({
  beforeLoad: ({ params }) => {
    const locale = localeOf(params.locale);
    if (locale === null) throw notFound();
    return { locale };
  },
});
