import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * A test fixture for the real-backend tests (`e2e/backend`): the conversation engine on a page of its
 * own, driven from the test (`src/preview/EngineDriverPage.tsx`). Like the design playground, it exists
 * in the development server and in `--mode design-preview` builds only; a production build compiles it
 * out.
 */
const EngineDriverPage =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({
        default: (await import("../preview/EngineDriverPage")).EngineDriverPage,
      }))
    : null;

/** The page, with the app's own API client (`main.tsx`), from the router's context. */
function EngineDriverRoute() {
  const { api } = Route.useRouteContext();
  return EngineDriverPage ? <EngineDriverPage api={api} /> : null;
}

export const Route = createFileRoute("/preview/engine")({
  component: EngineDriverPage ? EngineDriverRoute : () => null,
});
