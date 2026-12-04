import { Link } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { Button, LinkButton } from "../../components/button";
import { Input } from "../../components/input";
import { type AuthFailure, useAuth } from "../../lib/auth";
import { useLocale } from "../../lib/i18n/preference";
import { AuthNotice, AuthPanel } from "./AuthPanel";
import { failureMessageId, normalizeEmail, useT } from "./copy";
import { type FieldErrors, firstInvalid, requireFilled } from "./fields";
import { ProviderButtons } from "./ProviderButtons";
import { ResendLink } from "./ResendLink";
import { useCaptcha } from "./useCaptcha";

type Field = "email" | "password";
const ORDER: readonly Field[] = ["email", "password"];

/**
 * Creating an account: Google, Facebook, or an email and password. The server confirms the address by
 * email before the account can sign in with a password, so success leads to "Check your email", worded
 * so it stays true for an address that already has an account (the server answers both alike).
 * The interface language goes with the request, for the emails sent before the account exists (D23).
 */
export function SignUpForm({ returnTo }: { returnTo: string | null }) {
  const auth = useAuth();
  const t = useT();
  const locale = useLocale();
  const captcha = useCaptcha();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [failure, setFailure] = useState<AuthFailure | "captcha_unavailable" | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const address = normalizeEmail(email);
    const missing = requireFilled(
      ORDER,
      { email: address, password },
      { email: "auth.error.emailRequired", password: "auth.error.newPasswordRequired" },
    );
    setErrors(missing);
    setFailure(null);
    const invalid = firstInvalid(missing, ORDER);
    if (invalid !== null) {
      (invalid === "email" ? emailField : passwordField).current?.focus();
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
    const outcome = await auth.signUp({ email: address, password, captchaToken, locale });
    captcha.reset();
    if (!outcome.ok) {
      setPending(false);
      setFailure(outcome.failure);
      if (outcome.failure === "weak_password") passwordField.current?.focus();
      return;
    }
    // A server set to confirm by email returns no session; one that signs in at once changes the
    // session, and the router moves on by itself.
    if (outcome.confirmationSent) {
      setPending(false);
      setSentTo(address);
    }
  };

  if (sentTo !== null) {
    return (
      <AuthPanel
        title={t("auth.checkEmail.title")}
        lead={<p>{t("auth.checkEmail.body", { email: sentTo })}</p>}
      >
        {captcha.widget}
        <ResendLink email={sentTo} captcha={captcha} />
        <p className="eulen-auth-switch">
          <LinkButton
            render={<Link to="/sign-in" search={returnTo === null ? {} : { next: returnTo }} />}
            href="/sign-in"
          >
            {t("auth.backToSignIn")}
          </LinkButton>
        </p>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel title={t("auth.signUp.title")}>
      <ProviderButtons returnTo={returnTo} />
      <p className="eulen-auth-divider">
        <span>{t("auth.or")}</span>
      </p>
      <form className="eulen-auth-form" noValidate onSubmit={(event) => void submit(event)}>
        <Input
          ref={emailField}
          label={t("auth.email")}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          size="lg"
          value={email}
          onValueChange={setEmail}
          {...(errors.email === undefined ? {} : { error: t(errors.email) })}
        />
        <Input
          ref={passwordField}
          label={t("auth.password")}
          type="password"
          name="new-password"
          autoComplete="new-password"
          size="lg"
          value={password}
          onValueChange={setPassword}
          {...(errors.password === undefined ? {} : { error: t(errors.password) })}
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
          loadingLabel={t("auth.signUp.pending")}
        >
          {t("auth.signUp.submit")}
        </Button>
      </form>
      <p className="eulen-auth-switch">
        <span>{t("auth.toSignIn.prompt")}</span>
        <LinkButton
          render={<Link to="/sign-in" search={returnTo === null ? {} : { next: returnTo }} />}
          href="/sign-in"
        >
          {t("auth.toSignIn.link")}
        </LinkButton>
      </p>
    </AuthPanel>
  );
}
