import { Link } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, LinkButton } from "../../components/button";
import { Input } from "../../components/input";
import { type AuthFailure, rememberSignUpReturn, useAuth } from "../../lib/auth";
import { isolate } from "../../lib/i18n/isolate";
import { useLocale } from "../../lib/i18n/preference";
import { forgetKey, keepKey, normalizeKey, waitingKey } from "../institution/key";
import type { KeyMessageId } from "../institution/key-messages";
import { KeyI18n } from "../institution/KeyI18n";
import { SignUpKey } from "../institution/SignUpKey";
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
 * An activation key, typed here or brought by a key link, waits in this browser through the
 * confirmation and is offered on the first signed-in screen (36-institution.md §6).
 */
export function SignUpForm({ returnTo }: { returnTo: string | null }) {
  return (
    <KeyI18n>
      <SignUp returnTo={returnTo} />
    </KeyI18n>
  );
}

function SignUp({ returnTo }: { returnTo: string | null }) {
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
  // A key a link brought, not yet offered to anyone: never one typed here by someone else (I17).
  const [waiting] = useState(() => {
    const kept = waitingKey();
    return kept !== null && kept.email === null && !kept.offered ? kept : null;
  });
  const [key, setKey] = useState(waiting?.key ?? "");
  const [keyKept, setKeyKept] = useState(false);
  const intl = useIntl();
  const tk = (id: KeyMessageId) => intl.formatMessage({ id });
  const emailField = useRef<HTMLInputElement>(null);

  /**
   * Keeps the key typed here for after the account exists, for this address only when one is typed
   * (I17), or nothing if the field is empty.
   */
  const keepTypedKey = (address: string | null) => {
    const kept = normalizeKey(key) !== "";
    if (kept) keepKey(key, Date.now(), address);
    else forgetKey();
    setKeyKept(kept);
  };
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
    // Before the request: a server that signs in at once moves the router on by itself.
    keepTypedKey(address);
    let captchaToken: string;
    try {
      captchaToken = await captcha.token();
    } catch {
      setPending(false);
      // Nothing was created: a key kept for it waits for no one (the field still holds it).
      forgetKey();
      setKeyKept(false);
      setFailure("captcha_unavailable");
      return;
    }
    const outcome = await auth.signUp({ email: address, password, captchaToken, locale });
    captcha.reset();
    if (!outcome.ok) {
      setPending(false);
      forgetKey();
      setKeyKept(false);
      setFailure(outcome.failure);
      if (outcome.failure === "weak_password") passwordField.current?.focus();
      return;
    }
    // A server set to confirm by email returns no session; one that signs in at once changes the
    // session, and the router moves on by itself.
    if (outcome.confirmationSent) {
      // Where this sign-up was headed waits for the confirmation link (redirect.ts).
      rememberSignUpReturn(returnTo);
      setPending(false);
      setSentTo(address);
    }
  };

  if (sentTo !== null) {
    return (
      <AuthPanel
        title={t("auth.checkEmail.title")}
        lead={
          <>
            <p>{t("auth.checkEmail.body", { email: isolate(sentTo) })}</p>
            {keyKept ? <p>{tk("key.checkEmail")}</p> : null}
          </>
        }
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
      <SignUpKey value={key} onValueChange={setKey} fromLink={waiting !== null} />
      <ProviderButtons returnTo={returnTo} onLeave={() => keepTypedKey(null)} />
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
