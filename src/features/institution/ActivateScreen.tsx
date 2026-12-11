import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { cue } from "../../lib/sound/sound";
import { BillingI18n } from "../billing/BillingI18n";
import { longDate, planName } from "../billing/words";
import { useRouterAnchor } from "../chat/anchor";
import "../shell/shell.css";
import { Placeholder } from "../../components/placeholder";
import { useSession } from "../../lib/auth";
import { useMe } from "../preferences/usePreferences";
import { forgetKey, keyFor, markKeyOffered } from "./key";
import type { KeyMessageId } from "./key-messages";
import { KeyI18n } from "./KeyI18n";
import { type Activated, KeyForm } from "./KeyForm";
import "./key.css";

/**
 * `/activate` (36-institution.md §6.3): use an activation key, filled in when one is waiting in this
 * browser, with what activating means for the student said before the one press. Never a gate: Not now
 * sets the key aside and goes on to a new chat.
 */
export function ActivateScreen({ next }: { next: string }) {
  return (
    <BillingI18n>
      <KeyI18n>
        <Waiting next={next} />
      </KeyI18n>
    </BillingI18n>
  );
}

/**
 * Reads the key waiting for this account once the account is known (I17): a key offered to another
 * account, or typed at sign-up with another address, is forgotten and never shown.
 */
function Waiting({ next }: { next: string }) {
  const session = useSession();
  const me = useMe().data;
  if (session.status !== "signed_in" || me === undefined) {
    return (
      <div className="eulen-settings-page" aria-busy="true">
        <div className="eulen-page">
          <Placeholder variant="lines" count={3} />
        </div>
      </div>
    );
  }
  return <Activate next={next} userId={session.userId} email={me.email} />;
}

function Activate({ next, userId, email }: { next: string; userId: string; email: string }) {
  const intl = useIntl();
  const t = (id: KeyMessageId, values?: Record<string, string>) =>
    intl.formatMessage({ id }, values);
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  // Read once: using or setting the key aside forgets it, and the screen keeps what it showed.
  const [waiting] = useState(() => keyFor({ userId, email }));
  const [activated, setActivated] = useState<Activated | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Offered now: the signed-in guard never sends the student here again for this key (I5).
  // Before the first paint, so no move made the moment it shows can be sent back here.
  useLayoutEffect(() => markKeyOffered(userId), [userId]);

  useEffect(() => {
    if (activated !== null) heading.current?.focus();
  }, [activated]);

  if (activated !== null) {
    const date = longDate(intl, activated.paidThrough);
    const institution = activated.institution;
    return (
      <div className="eulen-settings-page">
        <div className="eulen-page">
          <h2 ref={heading} className="eulen-key-success" tabIndex={-1}>
            {t("key.success.title", { plan: planName(intl, activated.tier) })}
          </h2>
          <p className="eulen-page-lead">
            {date === null
              ? intl.formatMessage(
                  { id: "key.success.bodyUndated" },
                  { institution: <bdi key="i">{institution}</bdi> },
                )
              : intl.formatMessage(
                  { id: "key.success.body" },
                  { institution: <bdi key="i">{institution}</bdi>, date },
                )}
          </p>
          <div className="eulen-key-actions">
            <ButtonLink href={next} render={renderLink}>
              {t(next === "/" ? "key.startChat" : "key.continue")}
            </ButtonLink>
            <ButtonLink href="/plan" render={renderLink} variant="outline">
              {t("key.seePlan")}
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="eulen-settings-page">
      <div className="eulen-page">
        <p className="eulen-page-lead">{t("key.lead")}</p>
        {waiting === null ? null : <p className="eulen-key-note">{t("key.filled")}</p>}
        <KeyForm
          initialKey={waiting?.key ?? ""}
          submitVariant="primary"
          linkToPlan
          notice={<p className="eulen-key-note">{t("key.privacy")}</p>}
          secondary={
            <Button
              variant="ghost"
              onClick={() => {
                forgetKey();
                void navigate({ href: next });
              }}
            >
              {t("key.notNow")}
            </Button>
          }
          onActivated={(done) => {
            cue("success");
            setActivated(done);
          }}
        />
      </div>
    </div>
  );
}
