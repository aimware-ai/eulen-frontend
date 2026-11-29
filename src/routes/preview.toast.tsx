import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * Internal design preview (founder instruction, 2026-11-29). It exists in the development server and
 * in builds made with `--mode design-preview` (the end-to-end tests). In a production build the branch
 * below is compiled out, with the preview's code, styles and fonts, so it never reaches students.
 */
const ToastPreview =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({ default: (await import("../preview/ToastPreview")).ToastPreview }))
    : null;

export const Route = createFileRoute("/preview/toast")({
  component: () => (ToastPreview ? <ToastPreview /> : null),
});
