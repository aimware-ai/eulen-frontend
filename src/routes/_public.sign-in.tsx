import { createFileRoute } from "@tanstack/react-router";
import { SignInForm } from "../features/auth/SignInForm";
import { BootSkeleton } from "../features/shell/BootSkeleton";
import { safeReturnPath } from "../lib/auth";
import { leaveIfSignedIn, validateNext } from "./-public";

export const Route = createFileRoute("/_public/sign-in")({
  validateSearch: validateNext,
  beforeLoad: ({ context, search }) => leaveIfSignedIn(context.auth, search.next),
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  // The skeleton is the same as the page's static one, so it may give way at once: no flicker to prevent
  // (the router otherwise holds a pending screen for at least 500 ms).
  pendingMinMs: 0,
  component: () => <SignInForm returnTo={safeReturnPath(Route.useSearch().next)} />,
});
