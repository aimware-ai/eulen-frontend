import { useState } from "react";
import { LinkButton } from "../../components/button";
import { type AuthFailure, useAuth } from "../../lib/auth";
import { isolate } from "../../lib/i18n/isolate";
import type { MessageId } from "../../lib/i18n/messages";
import { failureMessageId, useT } from "./copy";
import type { Captcha } from "./useCaptcha";

type State =
  | { step: "idle" }
  | { step: "sending" }
  | { step: "sent" }
  | { step: "failed"; failure: AuthFailure | "captcha_unavailable" };

/**
 * "Send a new link" for an account whose email is not confirmed yet. It sends the confirmation again
 * (the server needs a captcha token for it too), then says where it went, in words that stay true when
 * the address needs no link (the server does not say which, so an address cannot be probed).
 */
export function ResendLink({
  email,
  captcha,
  label = "auth.resend",
  sent = "auth.resent",
}: {
  email: string;
  captcha: Captcha;
  label?: MessageId;
  sent?: MessageId;
}) {
  const auth = useAuth();
  const t = useT();
  const [state, setState] = useState<State>({ step: "idle" });

  const resend = async () => {
    setState({ step: "sending" });
    let captchaToken: string;
    try {
      captchaToken = await captcha.token();
    } catch {
      setState({ step: "failed", failure: "captcha_unavailable" });
      return;
    }
    const outcome = await auth.resendConfirmation({ email, captchaToken });
    captcha.reset();
    setState(outcome.ok ? { step: "sent" } : { step: "failed", failure: outcome.failure });
  };

  if (state.step === "sent") {
    return <output className="eulen-auth-followup">{t(sent, { email: isolate(email) })}</output>;
  }
  return (
    <span className="eulen-auth-followup">
      <LinkButton
        underline="always"
        disabled={state.step === "sending"}
        aria-busy={state.step === "sending" || undefined}
        onClick={() => void resend()}
      >
        {state.step === "sending" ? t("auth.resending") : t(label)}
      </LinkButton>
      {state.step === "failed" ? (
        <span role="alert">
          {state.failure === "captcha_unavailable"
            ? t("auth.error.captchaUnavailable")
            : t(failureMessageId(state.failure), { email: isolate(email) })}
        </span>
      ) : null}
    </span>
  );
}
