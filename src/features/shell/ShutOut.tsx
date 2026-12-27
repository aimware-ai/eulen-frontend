import { useEffect, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { ReferenceId } from "../../components/reference-id";
import { ApiError, useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { MessageId } from "../../lib/i18n/messages";
import { AuthNotice, AuthPanel } from "../auth/AuthPanel";
import { openBillingSettings } from "../billing/api";
import { paymentNavigation } from "../billing/leave";
import { DeleteAccount } from "../settings/DeleteAccountSection";
import { SupportLink } from "../support/SupportLink";
import { focusMain } from "./focus-main";

/**
 * Eulen has suspended or closed the account (`account_suspended`, `account_closed`;
 * 23-settings-account.md §6). The reason is in the email the person was sent. Of everything in the app
 * the backend leaves them two things: their plan's billing page, to pay or to cancel, and deleting the account.
 */
export function ShutOut({
  state,
  email,
}: {
  state: "suspended" | "closed";
  /** The account's address, where the account was read before it was shut out. */
  email: string | null;
}) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const auth = useAuth();
  const client = useApiClient();
  const [opening, setOpening] = useState<"manage" | "cancel" | null>(null);
  const [failure, setFailure] = useState<{ words: MessageId; reference: string | null } | null>(
    null,
  );

  useEffect(focusMain, []);

  async function openPlan(action?: "cancel") {
    setOpening(action ?? "manage");
    setFailure(null);
    try {
      paymentNavigation.assign(await openBillingSettings(client, action));
    } catch (error) {
      const refused = error instanceof ApiError ? error : null;
      setFailure(
        refused?.code === "no_billing_account"
          ? { words: "account.gate.plan.none", reference: null }
          : refused?.kind === "network" || refused?.kind === "timeout"
            ? { words: "account.gate.connection", reference: null }
            : { words: "account.gate.plan.failed", reference: refused?.correlationId ?? null },
      );
    }
    setOpening(null);
  }

  return (
    <AuthPanel
      title={t(`account.gate.${state}.title`)}
      lead={
        <p>
          <FormattedMessage
            id={`account.gate.${state}.body`}
            values={{ email: <SupportLink desk="support" /> }}
          />
        </p>
      }
    >
      {failure === null ? null : (
        <AuthNotice tone="failure">
          {t(failure.words)}
          {failure.reference === null ? null : <ReferenceId id={failure.reference} />}
        </AuthNotice>
      )}
      <Button
        variant="primary"
        size="lg"
        fullWidth
        loading={opening === "manage"}
        loadingLabel={t("account.gate.plan.opening")}
        onClick={() => void openPlan()}
      >
        {t("account.gate.plan.open")}
      </Button>
      {state === "suspended" ? (
        // On its own: a plan that is owed for can be cancelled nowhere else. A closed account's has ended.
        <Button
          variant="outline"
          size="lg"
          fullWidth
          loading={opening === "cancel"}
          loadingLabel={t("account.gate.plan.opening")}
          onClick={() => void openPlan("cancel")}
        >
          {t("account.gate.plan.cancel")}
        </Button>
      ) : null}
      <Button variant="ghost" size="lg" fullWidth onClick={() => void auth.signOut()}>
        {t("app.signOut")}
      </Button>
      <DeleteAccount email={email} column="ghost" />
    </AuthPanel>
  );
}
