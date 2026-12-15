import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "../../components/button";
import { toast } from "../../components/toast/toast";
import {
  type AuthRedirect,
  OAUTH_CALLBACK_PATH,
  type RedirectOutcome,
  takeAuthRedirect,
  useAuth,
  VERIFY_PATH,
} from "../../lib/auth";
import type { MessageId } from "../../lib/i18n/messages";
import { AuthPanel, AuthWaiting } from "./AuthPanel";
import { useT } from "./copy";

type Failed = Extract<RedirectOutcome, { ok: false }>;

interface Explanation {
  title: MessageId;
  body: MessageId;
  action: { label: MessageId; to: "/sign-in" | "/forgot-password" };
}

/** What a failed redirect tells the student: after OAuth, by what failed; after an email link, also by the flow that sent it. */
export function explain(outcome: Failed, path: AuthRedirect["path"]): Explanation {
  const signIn = { label: "auth.backToSignIn", to: "/sign-in" } as const;
  const newLink = { label: "auth.reset.newLink", to: "/forgot-password" } as const;
  if (path === OAUTH_CALLBACK_PATH) {
    // A Google or Facebook sign-in sent no link and confirmed no address: whatever went wrong (it was
    // finished in another browser, or took too long), the honest account is that it didn't finish.
    if (outcome.failure === "provider_denied") {
      return {
        title: "auth.provider.denied.title",
        body: "auth.provider.denied.body",
        action: signIn,
      };
    }
    return {
      title: "auth.redirect.failed.title",
      body:
        outcome.failure === "connection"
          ? "auth.redirect.connection.body"
          : "auth.redirect.failed.body",
      action: signIn,
    };
  }
  switch (outcome.failure) {
    case "link_other_browser":
      // The server confirmed the address before it handed over the code, so a sign-up link opened in
      // another browser has done its work; a reset link has not, and must be opened where it was asked.
      return outcome.flow === "recovery"
        ? {
            title: "auth.link.otherBrowser.title",
            body: "auth.link.otherBrowser.body",
            action: newLink,
          }
        : { title: "auth.link.confirmed.title", body: "auth.link.confirmed.body", action: signIn };
    case "link_expired":
      return {
        title: "auth.link.expired.title",
        body: "auth.link.expired.body",
        action: outcome.flow === "recovery" ? newLink : signIn,
      };
    case "connection":
      return {
        title: "auth.redirect.failed.title",
        body: "auth.redirect.connection.body",
        action: signIn,
      };
    default:
      // Anything else an email link can come back with (a bare refusal included) means it no longer works.
      return { title: "auth.link.expired.title", body: "auth.link.expired.body", action: signIn };
  }
}

/**
 * Finishes an email link (`/verify`) or an OAuth sign-in (`/auth/callback`) with the values captured
 * from the address before anything ran (`lib/auth/redirect.ts`), exactly once. While it works, it says
 * so. On success the student goes where they were headed: "Choose a new password" after a reset link,
 * the page they came from after OAuth, otherwise home. On failure it explains, in the flow's terms, and
 * offers the one next step that helps.
 */
export function RedirectScreen({ path }: { path: AuthRedirect["path"] }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const t = useT();
  const started = useRef(false);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [halfChanged, setHalfChanged] = useState(false);

  useEffect(() => {
    // Once per page: React may run effects twice in development, and a code is exchangeable once.
    if (started.current) return;
    started.current = true;
    void auth.completeRedirect(takeAuthRedirect(path)).then(async (outcome) => {
      if (!outcome.ok) {
        setFailed(outcome);
        return;
      }
      // An email change waits for the other address's link (the server's secure change): said here,
      // since nothing has changed yet.
      if (outcome.emailChange === "partial") {
        setHalfChanged(true);
        return;
      }
      if (outcome.recovery) await navigate({ to: "/reset-password", replace: true });
      else await navigate({ href: outcome.returnTo ?? "/", replace: true });
      if (outcome.emailChange === "done") {
        toast({ status: "success", title: t("auth.verify.emailChange.done") });
      }
    });
  }, [auth, navigate, path, t]);

  if (halfChanged) {
    return (
      <AuthPanel
        title={t("auth.verify.emailChange.partial.title")}
        lead={<p>{t("auth.verify.emailChange.partial.body")}</p>}
      >
        <ButtonLink variant="primary" size="lg" fullWidth render={<Link to="/" />} href="/">
          {t("auth.verify.openEulen")}
        </ButtonLink>
      </AuthPanel>
    );
  }

  if (failed === null) {
    return (
      <AuthWaiting
        label={t(path === VERIFY_PATH ? "auth.verify.pending" : "auth.callback.pending")}
      />
    );
  }
  const { title, body, action } = explain(failed, path);
  return (
    <AuthPanel title={t(title)} lead={<p>{t(body)}</p>}>
      <ButtonLink
        variant="primary"
        size="lg"
        fullWidth
        render={<Link to={action.to} />}
        href={action.to}
      >
        {t(action.label)}
      </ButtonLink>
    </AuthPanel>
  );
}
