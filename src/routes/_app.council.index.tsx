import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Council's old address (D40): Council is a mode of Chat now, turned on in the composer, so an old
 * link or bookmark lands in a new chat.
 */
export const Route = createFileRoute("/_app/council/")({
  beforeLoad: () => {
    // TanStack Router's redirects are thrown by design.
    // oxlint-disable-next-line typescript/only-throw-error
    throw redirect({ to: "/", replace: true });
  },
});
