import { createFileRoute } from "@tanstack/react-router";
import { RedirectScreen } from "../features/auth/RedirectScreen";
import { VERIFY_PATH } from "../lib/auth";

/** Where email links land (sign-up confirmation, password reset): `eulen-backend`'s `MAILER_URLPATHS`. */
export const Route = createFileRoute("/_public/verify")({
  component: () => <RedirectScreen path={VERIFY_PATH} />,
});
