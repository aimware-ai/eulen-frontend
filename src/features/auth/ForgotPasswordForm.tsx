import { Link } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { Button, LinkButton } from "../../components/button";
import { Input } from "../../components/input";
import { type AuthFailure, useAuth } from "../../lib/auth";
import { isolate } from "../../lib/i18n/isolate";
import { AuthNotice, AuthPanel } from "./AuthPanel";
import { failureMessageId, normalizeEmail, useT } from "./copy";
import { useCaptcha } from "./useCaptcha";

/**
 * Asking for a password-reset link. The server answers the same whether or not the address has an
 * account, so the confirmation says "if an account uses it": true either way, and no address can be
 * probed. The link returns to `/verify`, which hands the student to "Choose a new password".
 */
export function ForgotPasswordForm() {
  const auth = useAuth();
  const t = useT();
  const captcha = useCaptcha();
  const [email, setEmail] = useState("");
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState<AuthFailure | "captcha_unavailable" | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const address = normalizeEmail(email);
    setFailure(null);
    setMissing(address === "");
    if (address === "") {
      field.current?.focus();
      return;
    }
    setPending(true);
    let captchaToken: string;
    try {
      captchaToken = await captcha.token();
    } catch {
      setPending(false);
      setFailure("captcha_unavailable");
      return;
    }
    const outcome = await auth.requestPasswordReset({ email: address, captchaToken });
    captcha.reset();
    setPending(false);
    if (outcome.ok) setSentTo(address);
    else setFailure(outcome.failure);
  };

  const back = (
    <p className="eulen-auth-switch">
      <LinkButton render={<Link to="/sign-in" />} href="/sign-in">
        {t("auth.backToSignIn")}
      </LinkButton>
    </p>
  );

  if (sentTo !== null) {
    return (
      <AuthPanel
        title={t("auth.checkEmail.title")}
        lead={<p>{t("auth.forgot.sent.body", { email: isolate(sentTo) })}</p>}
      >
        {back}
      </AuthPanel>
    );
  }

  return (
    <AuthPanel title={t("auth.forgot.title")} lead={<p>{t("auth.forgot.lead")}</p>}>
      <form className="eulen-auth-form" noValidate onSubmit={(event) => void submit(event)}>
        <Input
          ref={field}
          label={t("auth.email")}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          size="lg"
          value={email}
          onValueChange={setEmail}
          {...(missing ? { error: t("auth.error.emailRequired") } : {})}
        />
        {captcha.widget}
        {failure === null ? null : (
          <AuthNotice tone="failure">
            {failure === "captcha_unavailable"
              ? t("auth.error.captchaUnavailable")
              : t(failureMessageId(failure), { email: normalizeEmail(email) })}
          </AuthNotice>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={pending}
          loadingLabel={t("auth.forgot.pending")}
        >
          {t("auth.forgot.submit")}
        </Button>
      </form>
      {back}
    </AuthPanel>
  );
}
