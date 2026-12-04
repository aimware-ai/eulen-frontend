import { createFileRoute } from "@tanstack/react-router";
import { RedirectScreen } from "../features/auth/RedirectScreen";
import { OAUTH_CALLBACK_PATH } from "../lib/auth";

/** Where Google and Facebook sign-in return, with a PKCE code (`lib/auth`). */
export const Route = createFileRoute("/_public/auth/callback")({
  component: () => <RedirectScreen path={OAUTH_CALLBACK_PATH} />,
});
