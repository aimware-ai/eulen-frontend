import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
} from "../../components/modal";
import { toast } from "../../components/toast/toast";
import { type AuthFailure, useAuth } from "../../lib/auth";
import { failureMessageId, normalizeEmail } from "../auth/copy";
import type { Me } from "../preferences";
import { SettingsRow, SettingsSection, useT } from "./parts";

const METHODS_KEY = ["auth", "methods"] as const;

/** How the account signs in, and an email change waiting for its confirmations, from the sign-in server. */
function useSignInMethods() {
  const auth = useAuth();
  return useQuery({ queryKey: METHODS_KEY, queryFn: () => auth.signInMethods() });
}

/** The providers' names as the sign-in screens show them: proper names, the same in both languages. */
const PROVIDER_NAMES: Record<string, string> = { google: "Google", facebook: "Facebook" };

/**
 * The email: shown, then changed through the sign-in server's secure change, confirmed from both
 * addresses (21-settings-account.md §4.2, S4).
 */
function Email({ me, pending }: { me: Me; pending: string | null }) {
  const t = useT();
  const auth = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Focus follows the form: into its field when Change email opens it, back to Change email when it
  // closes, sent or cancelled, so it never drops to the page (WCAG 2.4.3).
  useEffect(() => {
    if (open) field.current?.focus();
    else if (wasOpen.current) changeButton.current?.focus();
    wasOpen.current = open;
  }, [open]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const email = normalizeEmail(value);
    if (email === "") {
      setError(t(failureMessageId("email_invalid")));
      return;
    }
    if (email.toLowerCase() === me.email.toLowerCase()) {
      setError(t("settings.email.same"));
      return;
    }
    setSending(true);
    setError(null);
    const outcome = await auth.changeEmail(email);
    setSending(false);
    if (!outcome.ok) {
      setError(t(failureMessageId(outcome.failure)));
      return;
    }
    setOpen(false);
    setValue("");
    await queryClient.invalidateQueries({ queryKey: METHODS_KEY });
  }

  return (
    <>
      <SettingsRow
        label={t("settings.email.label")}
        value={<bdi dir="ltr">{me.email}</bdi>}
        action={
          open ? undefined : (
            <Button ref={changeButton} variant="outline" size="sm" onClick={() => setOpen(true)}>
              {t("settings.email.change")}
            </Button>
          )
        }
      />
      {pending === null ? null : (
        <output className="eulen-settings-said">
          {t("settings.email.pending", { current: me.email, next: pending })}
        </output>
      )}
      {open ? (
        <form className="eulen-settings-form" onSubmit={(event) => void send(event)} noValidate>
          <Input
            label={t("settings.email.new")}
            type="email"
            autoComplete="email"
            dir="ltr"
            value={value}
            onValueChange={setValue}
            {...(error === null ? {} : { error })}
            ref={field}
          />
          <div className="eulen-settings-actions">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={sending}
              loadingLabel={t("settings.email.sending")}
            >
              {t("settings.email.send")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                setValue("");
                setError(null);
              }}
            >
              {t("settings.email.cancel")}
            </Button>
          </div>
        </form>
      ) : null}
    </>
  );
}

/**
 * Changing the password: a code is sent to the account's email first, then the code and the new password
 * are asked for together, in one dialog (S5).
 */
function PasswordDialog({ me, onClose }: { me: Me; onClose: () => void }) {
  const t = useT();
  const auth = useAuth();
  const [stage, setStage] = useState<"start" | "sent">("start");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"sending" | "saving" | null>(null);
  const [failure, setFailure] = useState<AuthFailure | "missing" | null>(null);
  const codeField = useRef<HTMLInputElement>(null);

  // Once the code is on its way, focus goes to where it is typed.
  useEffect(() => {
    if (stage === "sent") codeField.current?.focus();
  }, [stage]);

  async function sendCode() {
    setBusy("sending");
    setFailure(null);
    const outcome = await auth.sendReauthenticationCode();
    setBusy(null);
    if (outcome.ok) setStage("sent");
    else setFailure(outcome.failure);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (code.trim() === "" || password === "") {
      setFailure("missing");
      return;
    }
    setBusy("saving");
    setFailure(null);
    const outcome = await auth.changePassword(password, code.trim());
    setBusy(null);
    if (!outcome.ok) {
      setFailure(outcome.failure);
      return;
    }
    toast({ id: "settings-password", status: "success", title: t("settings.password.changed") });
    onClose();
  }

  const said =
    failure === null
      ? null
      : failure === "missing"
        ? t("settings.password.missing")
        : t(failureMessageId(failure));

  return (
    <ModalContent size="sm">
      <ModalHeader>
        <ModalTitle>{t("settings.password.title")}</ModalTitle>
      </ModalHeader>
      <form onSubmit={(event) => void save(event)} noValidate>
        <ModalBody className="eulen-settings-form">
          {stage === "start" ? null : (
            <output className="eulen-settings-said">
              {t("settings.password.codeSent", { email: me.email })}
            </output>
          )}
          {stage === "sent" ? (
            <>
              <Input
                label={t("settings.password.code")}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                value={code}
                onValueChange={setCode}
                ref={codeField}
              />
              <Input
                label={t("settings.password.new")}
                type="password"
                autoComplete="new-password"
                dir="ltr"
                value={password}
                onValueChange={setPassword}
              />
            </>
          ) : null}
          {said === null ? null : (
            <p className="eulen-settings-said" role="alert">
              {said}
            </p>
          )}
        </ModalBody>
        <ModalFooter className="eulen-settings-actions">
          {stage === "start" ? (
            <Button
              variant="primary"
              loading={busy === "sending"}
              loadingLabel={t("settings.password.sendingCode")}
              onClick={() => void sendCode()}
            >
              {t("settings.password.sendCode")}
            </Button>
          ) : (
            <>
              <Button
                type="submit"
                variant="primary"
                loading={busy === "saving"}
                loadingLabel={t("settings.password.saving")}
              >
                {t("settings.password.save")}
              </Button>
              <Button
                variant="ghost"
                loading={busy === "sending"}
                loadingLabel={t("settings.password.sendingCode")}
                onClick={() => void sendCode()}
              >
                {t("settings.password.resend")}
              </Button>
            </>
          )}
        </ModalFooter>
      </form>
    </ModalContent>
  );
}

/** The password, for an account that has one; otherwise how it signs in (S5). */
function Password({ me, password, providers }: { me: Me; password: boolean; providers: string[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!password) {
    const names = providers.map((provider) => PROVIDER_NAMES[provider] ?? provider);
    return names.length === 0 ? null : (
      <SettingsRow
        label={t("settings.password.label")}
        value={t("settings.password.provider", { provider: names.join(", ") })}
      />
    );
  }
  return (
    <SettingsRow
      label={t("settings.password.label")}
      value="••••••••"
      action={
        // The dialog's own trigger, so closing it gives focus back here.
        <Modal open={open} onOpenChange={setOpen}>
          <ModalTrigger variant="outline" size="sm">
            {t("settings.password.change")}
          </ModalTrigger>
          {open ? <PasswordDialog me={me} onClose={() => setOpen(false)} /> : null}
        </Modal>
      }
    />
  );
}

/** The account's sign-in details (21-settings-account.md §4.2). */
export function AccountSection({ me }: { me: Me }) {
  const t = useT();
  const methods = useSignInMethods();
  return (
    <SettingsSection title={t("settings.account.title")}>
      <Email me={me} pending={methods.data?.pendingEmail ?? null} />
      {methods.data === undefined ? null : (
        <Password me={me} password={methods.data.password} providers={methods.data.providers} />
      )}
    </SettingsSection>
  );
}
