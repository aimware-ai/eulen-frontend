import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "../features/auth/ResetPasswordForm";
import { BootSkeleton } from "../features/shell/BootSkeleton";

/** "Choose a new password": open to the recovery session a reset link starts (`ResetPasswordForm`). */
export const Route = createFileRoute("/_public/reset-password")({
  beforeLoad: ({ context }) => context.auth.ready(),
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  component: ResetPasswordForm,
});
