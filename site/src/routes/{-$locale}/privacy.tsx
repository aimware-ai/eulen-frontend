import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { PrivacyPolicyPage } from "../../pages/LegalPages";

export const Route = createFileRoute("/{-$locale}/privacy")({
  head: ({ params }) => pageHead("/privacy", localeOf(params.locale) ?? "en"),
  component: () => <PrivacyPolicyPage />,
});
