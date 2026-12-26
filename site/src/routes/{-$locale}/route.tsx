import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";

/**
 * Every page's language segment: none for English, `ar` for Arabic. Any other first segment names no
 * language (`false`: the router reads the address without one), and leads to Not found (`$.tsx`).
 */
export const Route = createFileRoute("/{-$locale}")({
  params: { parse: ({ locale }) => (localeOf(locale) === null ? false : { locale }) },
});
