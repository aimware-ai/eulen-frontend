import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordForm } from "../features/auth/ForgotPasswordForm";
import { BootSkeleton } from "../features/shell/BootSkeleton";
import { leaveIfSignedIn } from "./-public";

export const Route = createFileRoute("/_public/forgot-password")({
  beforeLoad: ({ context }) => leaveIfSignedIn(context.auth, undefined),
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  // The skeleton is the same as the page's static one, so it may give way at once: no flicker to prevent
  // (the router otherwise holds a pending screen for at least 500 ms).
  pendingMinMs: 0,
  component: ForgotPasswordForm,
});
