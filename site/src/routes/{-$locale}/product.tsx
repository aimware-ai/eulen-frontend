import { createFileRoute } from "@tanstack/react-router";
import { localeOf } from "../../locales";
import { pageHead } from "../../pages/head";
import { ProductPage } from "../../pages/ProductPage";

export const Route = createFileRoute("/{-$locale}/product")({
  head: ({ params }) => pageHead("/product", localeOf(params.locale) ?? "en"),
  component: ProductPage,
});
