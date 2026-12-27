import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { AboutPage } from "../../pages/AboutPage";

export const Route = createFileRoute("/{-$locale}/about")({
  head: ({ params }) => pageHead("/about", localeOf(params.locale) ?? "en"),
  component: AboutPage,
});
