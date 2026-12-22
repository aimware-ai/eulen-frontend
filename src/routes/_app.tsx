import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { BillingSlot } from "../features/billing/BillingSlot";
import { NotificationsSlot } from "../features/notifications";
import { Workspace } from "../features/chat/Workspace";
import { ConversationProvider } from "../features/conversation";
import { DraftsProvider } from "../features/drafts";
import { shouldOfferKey } from "../features/institution/key";
import { BootSkeleton } from "../features/shell/BootSkeleton";
import { SignedInScope } from "../features/shell/SignedInScope";
import { useSession } from "../lib/auth";

/**
 * Every signed-in screen. The guard waits for the stored session, then sends anyone signed out to
 * sign-in, keeping the address they asked for so signing in brings them back (`next`). It runs again
 * whenever the session changes (`__root.tsx`), so a session that ends in another tab, or is refused by
 * the server, leaves these screens at once.
 *
 * Inside: the account's scope, its drafts, the conversation engine, the plan's follower (doc 21 §4) and
 * the workspace frame, mounted once for every signed-in screen (19-workspace-architecture.md §4), so a
 * running answer stays followed while the student opens Settings, and the rail keeps its place. This route is its own chunk, loaded
 * only for a signed-in address, so none of it reaches the public screens' first paint.
 */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    await context.auth.ready();
    const state = context.auth.session.getState();
    if (state.status !== "signed_in") {
      // TanStack Router's redirects are thrown by design.
      // oxlint-disable-next-line typescript/only-throw-error
      throw redirect({ to: "/sign-in", search: { next: location.href }, replace: true });
    }
    // A key brought through sign-up or a key link is offered once, on the first signed-in screen
    // (36-institution.md I5): `/verify` and `/auth/callback` land here knowing nothing of keys.
    if (shouldOfferKey(location.pathname, state.userId)) {
      // Where the student was going waits behind it: Not now and Start a chat lead there.
      // oxlint-disable-next-line typescript/only-throw-error
      throw redirect({ to: "/activate", search: { next: location.href }, replace: true });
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
    <SignedInScope key={session.userId} userId={session.userId} client={api}>
      <DraftsProvider userId={session.userId}>
        <ConversationProvider>
          <BillingSlot userId={session.userId} />
          <NotificationsSlot />
          <Workspace>
            <Outlet />
          </Workspace>
        </ConversationProvider>
      </DraftsProvider>
    </SignedInScope>
  );
}
