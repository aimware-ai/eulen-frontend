import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * Internal design playground (founder instructions, 2026-11-29 and 2026-11-30). It exists in the
 * development server and in builds made with `--mode design-preview` (the end-to-end tests). In a
 * production build the branch below is compiled out, with the playground's code, styles and fonts, so
 * it never reaches students.
 */
const Playground =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({ default: (await import("../preview/Playground")).Playground }))
    : null;

export const Route = createFileRoute("/preview/")({
  component: () => (Playground ? <Playground /> : null),
});
