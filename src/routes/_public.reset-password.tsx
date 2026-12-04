import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "../features/auth/ResetPasswordForm";
import { BootSkeleton } from "../features/shell/BootSkeleton";

/** "Choose a new password": open to the recovery session a reset link starts (`ResetPasswordForm`). */
export const Route = createFileRoute("/_public/reset-password")({
  beforeLoad: ({ context }) => context.auth.ready(),
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  // The skeleton is the same as the page's static one, so it may give way at once: no flicker to prevent
  // (the router otherwise holds a pending screen for at least 500 ms).
  pendingMinMs: 0,
  component: ResetPasswordForm,
});
