import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { PrivacyAndSecurityPage } from "../../pages/PrivacyAndSecurityPage";

export const Route = createFileRoute("/{-$locale}/privacy-and-security")({
  head: ({ params }) => pageHead("/privacy-and-security", localeOf(params.locale) ?? "en"),
  component: PrivacyAndSecurityPage,
});
