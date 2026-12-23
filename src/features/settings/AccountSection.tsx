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
import { useIntl } from "react-intl";
import { ltr, SettingsBlock, SettingsRow, useT } from "./parts";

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
 * addresses (23-settings-account.md §4.2, S4).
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
          {t("settings.email.pending", { current: ltr(me.email), next: ltr(pending) })}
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
 * Changing the password (S5): the new password, then, only when the sign-in server asks for it
 * (`code_required`, its reauthentication policy), the code it has us email to the account. The server
 * decides when a code is needed; the dialog never asks for one the server would not check.
 */
function PasswordDialog({ me, onClose }: { me: Me; onClose: () => void }) {
  const t = useT();
  const auth = useAuth();
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"sending" | "saving" | null>(null);
  const [failure, setFailure] = useState<AuthFailure | "missing" | null>(null);
  const codeField = useRef<HTMLInputElement>(null);

  // Once the code is on its way, focus goes to where it is typed.
  useEffect(() => {
    if (codeSent) codeField.current?.focus();
  }, [codeSent]);

  async function sendCode() {
    setBusy("sending");
    setFailure(null);
    const outcome = await auth.sendReauthenticationCode();
    setBusy(null);
    if (outcome.ok) setCodeSent(true);
    else setFailure(outcome.failure);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (password === "" || (codeSent && code.trim() === "")) {
      setFailure("missing");
      return;
    }
    setBusy("saving");
    setFailure(null);
    const outcome = await auth.changePassword(password, codeSent ? code.trim() : null);
    setBusy(null);
    if (!outcome.ok && outcome.failure === "code_required" && !codeSent) {
      // The server's policy asks for reauthentication: the code goes to the account's email, and the
      // password typed stays.
      await sendCode();
      return;
    }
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
          <Input
            label={t("settings.password.new")}
            type="password"
            autoComplete="new-password"
            dir="ltr"
            value={password}
            onValueChange={setPassword}
          />
          {codeSent ? (
            <>
              <output className="eulen-settings-said">
                {t("settings.password.codeSent", { email: ltr(me.email) })}
              </output>
              <Input
                label={t("settings.password.code")}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                value={code}
                onValueChange={setCode}
                ref={codeField}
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
          <Button
            type="submit"
            variant="primary"
            loading={busy !== null}
            loadingLabel={t(
              busy === "sending" ? "settings.password.sendingCode" : "settings.password.saving",
            )}
          >
            {t("settings.password.save")}
          </Button>
          {codeSent ? (
            <Button variant="ghost" disabled={busy !== null} onClick={() => void sendCode()}>
              {t("settings.password.resend")}
            </Button>
          ) : null}
        </ModalFooter>
      </form>
    </ModalContent>
  );
}

/** The password, for an account that has one; otherwise how it signs in (S5). */
function Password({ me, password, providers }: { me: Me; password: boolean; providers: string[] }) {
  const t = useT();
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  if (!password) {
    const names = providers.map((provider) => PROVIDER_NAMES[provider] ?? provider);
    return names.length === 0 ? null : (
      <SettingsRow
        label={t("settings.password.label")}
        value={t("settings.password.provider", {
          provider: intl.formatList(names, { type: "conjunction" }),
        })}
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

/**
 * Signing out everywhere but here (S17): for a computer in a lab or a library left signed in. Nothing is
 * lost by it, so it asks nothing first; it says once it is done.
 */
function OtherDevices() {
  const t = useT();
  const auth = useAuth();
  const [ending, setEnding] = useState(false);
  async function end() {
    setEnding(true);
    const outcome = await auth.signOutOthers();
    setEnding(false);
    toast(
      outcome.ok
        ? {
            id: "settings-devices",
            status: "success",
            title: t("settings.devices.done"),
            // A session already open runs on the token it holds, which lasts an hour.
            description: t("settings.devices.done.body"),
          }
        : {
            id: "settings-devices",
            status: "failure",
            title: t("settings.devices.failed"),
            description: t(failureMessageId(outcome.failure)),
          },
    );
  }
  return (
    <SettingsRow
      label={t("settings.devices.label")}
      value={t("settings.devices.value")}
      action={
        <Button
          variant="outline"
          size="sm"
          loading={ending}
          loadingLabel={t("settings.devices.pending")}
          onClick={() => void end()}
        >
          {t("settings.devices.action")}
        </Button>
      }
    />
  );
}

/** How the account signs in (23-settings-account.md §4.2), the first part of the Account chapter. */
export function AccountSection({ me }: { me: Me }) {
  const t = useT();
  const methods = useSignInMethods();
  return (
    <SettingsBlock title={t("settings.signIn.title")}>
      <Email me={me} pending={methods.data?.pendingEmail ?? null} />
      {methods.data !== undefined ? (
        <Password me={me} password={methods.data.password} providers={methods.data.providers} />
      ) : methods.isError ? (
        // How the account signs in could not be read: said in place, not left out.
        <SettingsRow
          label={t("settings.password.label")}
          value={t("settings.password.loadFailed")}
          action={
            <Button variant="outline" size="sm" onClick={() => void methods.refetch()}>
              {t("settings.tryAgain")}
            </Button>
          }
        />
      ) : null}
      <OtherDevices />
    </SettingsBlock>
  );
}
