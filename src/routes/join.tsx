import { createFileRoute, redirect } from "@tanstack/react-router";
import { keepInvite } from "../features/study-groups/invite";

/**
 * An invite link (`/join#<token>`, 24-study-groups.md G1). The token is kept in this browser and the
 * fragment left behind, then the invite is shown at `/groups/join`; a student who is signed out signs
 * in or up first, and finds it still waiting there.
 */
export const Route = createFileRoute("/join")({
  beforeLoad: () => {
    keepInvite(window.location.hash);
    // TanStack Router's redirects are thrown by design.
    // oxlint-disable-next-line typescript/only-throw-error
    throw redirect({ to: "/groups/join", replace: true });
  },
});
