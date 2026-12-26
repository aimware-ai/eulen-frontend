import { useNavigate } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { ConfirmModal } from "../../components/modal";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cue } from "../../lib/sound/sound";
import { failureToast } from "../chat/failures";
import type { Me } from "../preferences";
import { deleteAccount } from "../preferences/api";
import { ltr, SettingsBlock, useT } from "./parts";

/**
 * Deletes the account after one destructive confirmation naming it, where its address is known. On success Eulen signs out here and
 * says so; there is no undo, because the backend offers none.
 */
export function DeleteAccount({
  email,
  column,
}: {
  email: string | null;
  /** In a column of full-width buttons: its weight among them. The confirmation carries the red. */
  column?: "outline" | "ghost";
}) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const auth = useAuth();
  const navigate = useNavigate();

  async function remove() {
    try {
      await deleteAccount(client);
    } catch (error) {
      toast(failureToast(error, intl, t("settings.delete.failed"), null, "settings-delete"));
      throw error;
    }
    cue("close", { emphasis: "strong" });
    await auth.signOut();
    await navigate({ to: "/sign-in", replace: true });
    toast({ id: "settings-delete", status: "success", title: t("settings.delete.done") });
  }

  return (
    <ConfirmModal
      trigger={
        column === undefined ? (
          <Button variant="destructive" size="sm">
            {t("settings.delete.action")}
          </Button>
        ) : (
          <Button variant={column} size="lg" fullWidth>
            {t("settings.delete.action")}
          </Button>
        )
      }
      title={
        email === null
          ? t("settings.delete.confirm.title.unnamed")
          : t("settings.delete.confirm.title", { email: ltr(email) })
      }
      description={t("settings.delete.confirm.body")}
      confirmLabel={t("settings.delete.action")}
      pendingLabel={t("settings.delete.confirm.pending")}
      cancelLabel={t("settings.delete.keep")}
      onConfirm={remove}
    />
  );
}

/**
 * Deleting the account (23-settings-account.md §4.6, S6): what happens, said plainly and true to
 * `DELETE /v1/me`, then the way to do it.
 */
export function DeleteAccountSection({ me }: { me: Me }) {
  const t = useT();
  return (
    <SettingsBlock title={t("settings.delete.title")} note={t("settings.delete.body")}>
      <div className="eulen-settings-actions">
        <DeleteAccount email={me.email} />
      </div>
    </SettingsBlock>
  );
}
