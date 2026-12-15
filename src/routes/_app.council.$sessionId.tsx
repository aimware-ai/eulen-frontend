import { createFileRoute, redirect } from "@tanstack/react-router";
import { councilLanding } from "../features/council/landing";

/**
 * A Council session's old address (D40): the session lives in its thread now, so the link lands there
 * (`features/council/landing.ts`).
 */
export const Route = createFileRoute("/_app/council/$sessionId")({
  beforeLoad: async ({ context, params, abortController }) => {
    const landing = await councilLanding(context.api, params.sessionId, abortController.signal);
    // TanStack Router's redirects are thrown by design.
    // oxlint-disable-next-line typescript/only-throw-error
    throw redirect({ ...landing, replace: true });
  },
});
