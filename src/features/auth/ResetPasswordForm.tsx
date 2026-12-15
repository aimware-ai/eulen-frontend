import { Link, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { Button, ButtonLink } from "../../components/button";
import { Input } from "../../components/input";
import { toast } from "../../components/toast/toast";
import { type AuthFailure, useAuth, useSession } from "../../lib/auth";
import { AuthNotice, AuthPanel } from "./AuthPanel";
import { failureMessageId, useT } from "./copy";

/**
 * "Choose a new password", reached only through a password-reset link (`/verify` signs the student in
 * for recovery). Without that, it says the link no longer works and offers a new one, since a page
 * reload ends the recovery state on purpose: setting a password without the old one is allowed for
 * that moment only. On success, a toast confirms it and the student is home.
 */
export function ResetPasswordForm() {
  const auth = useAuth();
  const session = useSession();
  const navigate = useNavigate();
  const t = useT();
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [pending, setPending] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  if (session.status !== "signed_in" || !session.recovery) {
    if (pending) return null;
    return (
      <AuthPanel
        title={t("auth.reset.unavailable.title")}
        lead={<p>{t("auth.reset.unavailable.body")}</p>}
      >
        <ButtonLink
          variant="primary"
          size="lg"
          fullWidth
          render={<Link to="/forgot-password" />}
          href="/forgot-password"
        >
          {t("auth.reset.newLink")}
        </ButtonLink>
      </AuthPanel>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setFailure(null);
    setMissing(password === "");
    if (password === "") {
      field.current?.focus();
      return;
    }
    setPending(true);
    const outcome = await auth.updatePassword(password);
    if (!outcome.ok) {
      setPending(false);
      setFailure(outcome.failure);
      field.current?.focus();
      return;
    }
    toast({ status: "success", title: t("auth.reset.saved") });
    await navigate({ to: "/", replace: true });
  };

  return (
    <AuthPanel title={t("auth.reset.title")}>
      <form className="eulen-auth-form" noValidate onSubmit={(event) => void submit(event)}>
        <Input
          ref={field}
          label={t("auth.newPassword")}
          type="password"
          name="new-password"
          autoComplete="new-password"
          size="lg"
          value={password}
          onValueChange={setPassword}
          {...(missing ? { error: t("auth.error.newPasswordRequired") } : {})}
        />
        {failure === null ? null : (
          <AuthNotice tone="failure">{t(failureMessageId(failure))}</AuthNotice>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={pending}
          loadingLabel={t("auth.reset.pending")}
        >
          {t("auth.reset.submit")}
        </Button>
      </form>
    </AuthPanel>
  );
}
