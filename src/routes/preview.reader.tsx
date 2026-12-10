import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The reader on a page of its own with the test files, for its end-to-end and visual checks
 * (35-reader.md §13). Like the design playground, it exists in the development server and in `--mode
 * design-preview` builds only; a production build compiles it out.
 */
const ReaderPage =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({ default: (await import("../preview/ReaderPage")).ReaderPage }))
    : null;

export const Route = createFileRoute("/preview/reader")({
  component: () => (ReaderPage ? <ReaderPage /> : null),
});
