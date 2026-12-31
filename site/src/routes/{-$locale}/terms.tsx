import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { TermsPage } from "../../pages/LegalPages";

export const Route = createFileRoute("/{-$locale}/terms")({
  head: ({ params }) => pageHead("/terms", localeOf(params.locale) ?? "en"),
  component: () => <TermsPage />,
});
