import { createFileRoute } from "@tanstack/react-router";
import { SignUpForm } from "../features/auth/SignUpForm";
import { BootSkeleton } from "../features/shell/BootSkeleton";
import { safeReturnPath } from "../lib/auth";
import { leaveIfSignedIn, validateNext } from "./-public";

export const Route = createFileRoute("/_public/sign-up")({
  validateSearch: validateNext,
  beforeLoad: ({ context, search }) => leaveIfSignedIn(context.auth, search.next),
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  component: () => <SignUpForm returnTo={safeReturnPath(Route.useSearch().next)} />,
});
