import { Link } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { Button, LinkButton } from "../../components/button";
import { Input } from "../../components/input";
import { type AuthFailure, useAuth } from "../../lib/auth";
import { AuthNotice, AuthPanel } from "./AuthPanel";
import { failureMessageId, normalizeEmail, useT } from "./copy";
import { type FieldErrors, firstInvalid, requireFilled } from "./fields";
import { ProviderButtons } from "./ProviderButtons";
import { ResendLink } from "./ResendLink";
import { useCaptcha } from "./useCaptcha";

type Field = "email" | "password";
const ORDER: readonly Field[] = ["email", "password"];

/**
 * Sign-in: Google, Facebook, or an email and password with the captcha the server requires. On success
 * the session changes and the router takes the student on (to `returnTo`, or home); the button keeps
 * saying "Signing in" until then. A refusal is said once, above the button, in the server's terms: an
 * account that is not confirmed yet gets a way to send its link again.
 */
export function SignInForm({ returnTo }: { returnTo: string | null }) {
  const auth = useAuth();
  const t = useT();
  const captcha = useCaptcha();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [failure, setFailure] = useState<AuthFailure | "captcha_unavailable" | null>(null);
  const [pending, setPending] = useState(false);
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const address = normalizeEmail(email);
    const missing = requireFilled(
      ORDER,
      { email: address, password },
      { email: "auth.error.emailRequired", password: "auth.error.passwordRequired" },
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
    const outcome = await auth.signIn({ email: address, password, captchaToken });
    captcha.reset();
    if (!outcome.ok) {
      setPending(false);
      setFailure(outcome.failure);
    }
  };

  return (
    <AuthPanel title={t("auth.signIn.title")}>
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
          autoComplete="username"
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
          name="password"
          autoComplete="current-password"
          size="lg"
          value={password}
          onValueChange={setPassword}
          {...(errors.password === undefined ? {} : { error: t(errors.password) })}
        />
        <div className="eulen-auth-row">
          <LinkButton
            size="sm"
            variant="secondary"
            render={<Link to="/forgot-password" />}
            href="/forgot-password"
          >
            {t("auth.forgot.link")}
          </LinkButton>
        </div>
        {captcha.widget}
        {failure === null ? null : (
          <AuthNotice tone="failure">
            {failure === "captcha_unavailable"
              ? t("auth.error.captchaUnavailable")
              : t(failureMessageId(failure), { email: normalizeEmail(email) })}
            {failure === "email_not_confirmed" ? (
              <ResendLink email={normalizeEmail(email)} captcha={captcha} />
            ) : null}
          </AuthNotice>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={pending}
          loadingLabel={t("auth.signIn.pending")}
        >
          {t("auth.signIn.submit")}
        </Button>
      </form>
      <p className="eulen-auth-switch">
        <span>{t("auth.toSignUp.prompt")}</span>
        <LinkButton
          render={<Link to="/sign-up" search={returnTo === null ? {} : { next: returnTo }} />}
          href="/sign-up"
        >
          {t("auth.toSignUp.link")}
        </LinkButton>
      </p>
    </AuthPanel>
  );
}
