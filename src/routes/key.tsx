import { createFileRoute, redirect } from "@tanstack/react-router";
import { keepKeyFromFragment } from "../features/institution/key";

/**
 * A key link (`/key#<key>`, 36-institution.md §3, I4). The key is kept in this browser and the fragment
 * left behind at once (`replace`), then the visitor goes on: to `/activate` if signed in, where it is
 * filled in for one press; to sign-up if not, where it waits through confirming the email.
 */
export const Route = createFileRoute("/key")({
  beforeLoad: async ({ context }) => {
    keepKeyFromFragment(window.location.hash);
    await context.auth.ready();
    const signedIn = context.auth.session.getState().status === "signed_in";
    // TanStack Router's redirects are thrown by design.
    // oxlint-disable-next-line typescript/only-throw-error
    throw redirect({ to: signedIn ? "/activate" : "/sign-up", replace: true });
  },
});
