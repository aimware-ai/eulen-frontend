import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { PricingPage } from "../../pages/PricingPage";

export const Route = createFileRoute("/{-$locale}/pricing")({
  head: ({ params }) => pageHead("/pricing", localeOf(params.locale) ?? "en"),
  component: PricingPage,
});
