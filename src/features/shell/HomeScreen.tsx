import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Spinner } from "../../components/spinner/Spinner";
import type { MessageId } from "../../lib/i18n/messages";
import { ResendLink } from "../auth/ResendLink";
import { useCaptcha } from "../auth/useCaptcha";
import { useMe } from "../preferences/usePreferences";
import "./shell.css";

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
}

/** An address inside a sentence, kept left to right and isolated, in either language (CLAUDE.md §5). */
function Address({ children }: { children: string }) {
  return <bdi dir="ltr">{children}</bdi>;
}

/** One page's heading and content, at the frame's reading width. */
function Page({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="eulen-page">
      <h1 className="eulen-page-title">{title}</h1>
      {children}
    </div>
  );
}

/**
 * The account's email is not confirmed: the backend lets the student in but refuses any work that
 * spends credits (`email_unverified`, eulen-backend §6.2). Says so, with the link's address, and offers
 * a new link.
 */
function UnverifiedNotice({ email }: { email: string }) {
  const t = useT();
  const captcha = useCaptcha();
  return (
    <section className="eulen-notice" aria-labelledby="eulen-unverified-title">
      <h2 className="eulen-notice-title" id="eulen-unverified-title">
        {t("home.unverified.title")}
      </h2>
      <p className="eulen-notice-body">
        <FormattedMessage
          id="home.unverified.body"
          values={{ email: <Address>{email}</Address> }}
        />
      </p>
      {captcha.widget}
      <ResendLink
        email={email}
        captcha={captcha}
        label="home.unverified.resend"
        sent="home.unverified.sent"
      />
    </section>
  );
}

/**
 * Home, once signed in. Only what the backend reports: the student's name if they gave one, the
 * address they signed in with, and, until it is confirmed, how to confirm it. Nothing is invented to
 * fill the page (CLAUDE.md §6 item 3).
 */
export function HomeScreen() {
  const t = useT();
  const me = useMe();
  const person = me.data;
  if (person === undefined) {
    return (
      <Page title={t("home.title")}>
        {me.isError ? (
          <section className="eulen-notice" role="alert" aria-labelledby="eulen-home-failed-title">
            <h2 className="eulen-notice-title" id="eulen-home-failed-title">
              {t("home.loadFailed.title")}
            </h2>
            <p className="eulen-notice-body">{t("home.loadFailed.body")}</p>
            <Button variant="outline" size="sm" onClick={() => void me.refetch()}>
              {t("home.loadFailed.retry")}
            </Button>
          </section>
        ) : (
          <output className="eulen-page-waiting">
            <Spinner />
            <span>{t("app.loading")}</span>
          </output>
        )}
      </Page>
    );
  }
  return (
    <Page
      title={
        person.display_name === null ? (
          t("home.title")
        ) : (
          <FormattedMessage
            id="home.titleNamed"
            values={{ name: <bdi>{person.display_name}</bdi> }}
          />
        )
      }
    >
      <p className="eulen-page-lead">
        <FormattedMessage
          id="home.signedInAs"
          values={{ email: <Address>{person.email}</Address> }}
        />
      </p>
      {person.email_verified ? null : <UnverifiedNotice email={person.email} />}
    </Page>
  );
}
