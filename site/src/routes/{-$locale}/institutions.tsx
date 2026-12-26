import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { InstitutionsPage } from "../../pages/InstitutionsPage";

export const Route = createFileRoute("/{-$locale}/institutions")({
  head: ({ params }) => pageHead("/institutions", localeOf(params.locale) ?? "en"),
  component: InstitutionsPage,
});
