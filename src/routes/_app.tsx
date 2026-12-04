import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppFrame } from "../features/shell/AppFrame";
import { BootSkeleton } from "../features/shell/BootSkeleton";
import { SignedInScope } from "../features/shell/SignedInScope";
import { useSession } from "../lib/auth";

/**
 * Every signed-in screen. The guard waits for the stored session, then sends anyone signed out to
 * sign-in, keeping the address they asked for so signing in brings them back (`next`). It runs again
 * whenever the session changes (`__root.tsx`), so a session that ends in another tab, or is refused by
 * the server, leaves these screens at once.
 */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    await context.auth.ready();
    if (context.auth.session.getState().status !== "signed_in") {
      // TanStack Router's redirects are thrown by design.
      // oxlint-disable-next-line typescript/only-throw-error
      throw redirect({ to: "/sign-in", search: { next: location.href }, replace: true });
    }
  },
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  // The skeleton is the same as the page's static one, so it may give way at once: no flicker to prevent
  // (the router otherwise holds a pending screen for at least 500 ms).
  pendingMinMs: 0,
  component: SignedIn,
});

function SignedIn() {
  const { api } = Route.useRouteContext();
  const session = useSession();
  // Between the session ending and the guard moving on, nothing of the account is drawn.
  if (session.status !== "signed_in") return null;
  return (
    <SignedInScope key={session.userId} client={api}>
      <AppFrame />
    </SignedInScope>
  );
}
