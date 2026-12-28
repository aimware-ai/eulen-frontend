import { useState } from "react";
import { Button } from "../../components/button";
import { type AuthFailure, type OAuthProvider, useAuth } from "../../lib/auth";
import { failureMessageId, useT } from "./copy";
import facebookMark from "./marks/facebook.svg";
import googleMark from "./marks/google.svg";
import { AuthNotice } from "./AuthPanel";

const PROVIDERS: readonly {
  provider: OAuthProvider;
  label: "auth.continueGoogle" | "auth.continueFacebook";
  mark: string;
}[] = [
  { provider: "google", label: "auth.continueGoogle", mark: googleMark },
  { provider: "facebook", label: "auth.continueFacebook", mark: facebookMark },
];

/**
 * Sign-in with Google or Facebook, the two providers `FRONTEND_TECH_STACK.md` §3.15 names, Facebook only
 * where the sign-in server has it on (`VITE_FACEBOOK_SIGN_IN`). Pressing one
 * leaves for the provider's page (PKCE; the code returns to `/auth/callback`). While it leaves, the
 * pressed button says so and the other waits; if the sign-in server cannot start it, the reason shows
 * here and both work again.
 */
export function ProviderButtons({
  returnTo,
  onLeave,
}: {
  returnTo: string | null;
  /** Called as the student leaves for a provider: sign-up keeps an activation key here then. */
  onLeave?: () => void;
}) {
  const auth = useAuth();
  const t = useT();
  const [leaving, setLeaving] = useState<OAuthProvider | null>(null);
  const [failure, setFailure] = useState<AuthFailure | null>(null);

  const offered = PROVIDERS.filter(
    ({ provider }) => provider !== "facebook" || import.meta.env.VITE_FACEBOOK_SIGN_IN !== "false",
  );

  const start = async (provider: OAuthProvider) => {
    setFailure(null);
    setLeaving(provider);
    onLeave?.();
    const outcome = await auth.signInWith(provider, returnTo);
    if (!outcome.ok) {
      setLeaving(null);
      setFailure(outcome.failure);
    }
  };

  return (
    <div className="eulen-auth-providers">
      {offered.map(({ provider, label, mark }) => (
        <Button
          key={provider}
          variant="outline"
          size="lg"
          fullWidth
          leadingIcon={<img className="eulen-auth-provider-mark" src={mark} alt="" />}
          loading={leaving === provider}
          loadingLabel={t("auth.leaving")}
          disabled={leaving !== null && leaving !== provider}
          onClick={() => void start(provider)}
        >
          {t(label)}
        </Button>
      ))}
      {failure === null ? null : (
        <AuthNotice tone="failure">{t(failureMessageId(failure))}</AuthNotice>
      )}
    </div>
  );
}
