import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { HomePage } from "../../pages/HomePage";

export const Route = createFileRoute("/{-$locale}/")({
  head: ({ params }) => pageHead("/", localeOf(params.locale) ?? "en"),
  component: HomePage,
});
