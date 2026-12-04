import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordForm } from "../features/auth/ForgotPasswordForm";
import { BootSkeleton } from "../features/shell/BootSkeleton";
import { leaveIfSignedIn } from "./-public";

export const Route = createFileRoute("/_public/forgot-password")({
  beforeLoad: ({ context }) => leaveIfSignedIn(context.auth, undefined),
  pendingComponent: BootSkeleton,
  pendingMs: 0,
  component: ForgotPasswordForm,
});
