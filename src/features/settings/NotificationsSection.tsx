import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { Switch } from "../../components/switch";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";
import { useCapabilities } from "../capabilities";
import { failureToast } from "../chat/failures";
import { useNotificationPreferences, useSetEmailPreference } from "./notifications";
import { SettingsSection, useT } from "./parts";
import { useIntl } from "react-intl";

/** The kinds of email, by the names their footers use (components/AuthEmail.md §7.2), in this order. */
const CATEGORIES: readonly { id: string; name: MessageId }[] = [
  { id: "usage_window", name: "settings.notifications.category.usage_window" },
  { id: "billing", name: "settings.notifications.category.billing" },
  { id: "streak_milestone", name: "settings.notifications.category.streak_milestone" },
  { id: "weekly_recap", name: "settings.notifications.category.weekly_recap" },
  { id: "agent_task_result", name: "settings.notifications.category.agent_task_result" },
  { id: "council_ready", name: "settings.notifications.category.council_ready" },
];

/**
 * Which emails Eulen sends (23-settings-account.md §4.5): one switch per kind the plan can produce
 * (S9), saved at once; in-app switches wait for the notification centre (S10).
 */
export function NotificationsSection() {
  const t = useT();
  const intl = useIntl();
  const preferences = useNotificationPreferences();
  const setEmail = useSetEmailPreference();
  const capabilities = useCapabilities();
  const plan = capabilities.data?.capabilities;

  /** Whether the plan can produce this kind of email at all: absent otherwise, never greyed. */
  const produced = (id: string) => {
    if (plan === undefined) return false;
    switch (id) {
      case "council_ready":
        return plan.council;
      case "agent_task_result":
        return plan.agent_tasks;
      case "weekly_recap":
        return plan.weekly_recap;
      case "streak_milestone":
        return plan.dashboard !== "none";
      default:
        return true;
    }
  };

  let body;
  if (
    (preferences.data === undefined && preferences.isError) ||
    (plan === undefined && capabilities.isError)
  ) {
    // Which emails the plan can send is read with the plan: either failing with nothing yet read leaves
    // nothing to show. A refresh that fails later keeps the switches already shown.
    body = (
      <div className="eulen-settings-actions">
        <p className="eulen-settings-said">{t("settings.notifications.loadFailed")}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (preferences.isError) void preferences.refetch();
            if (capabilities.isError) void capabilities.refetch();
          }}
        >
          {t("settings.tryAgain")}
        </Button>
      </div>
    );
  } else if (preferences.data === undefined || plan === undefined) {
    body = <Placeholder variant="lines" count={3} />;
  } else {
    body = CATEGORIES.filter((category) => produced(category.id)).flatMap((category) => {
      const setting = preferences.data.find((each) => each.category === category.id);
      if (setting === undefined) return [];
      return [
        <Switch
          key={category.id}
          label={t(category.name)}
          checked={setting.email}
          onCheckedChange={(enabled) =>
            setEmail.mutate(
              { category: category.id, enabled },
              {
                onError: (error) =>
                  toast(
                    failureToast(
                      error,
                      intl,
                      t("settings.notifications.failed"),
                      error instanceof ApiError && error.retryable
                        ? () => setEmail.mutate({ category: category.id, enabled })
                        : null,
                      `notifications-${category.id}`,
                    ),
                  ),
              },
            )
          }
        />,
      ];
    });
  }

  return (
    <SettingsSection
      title={t("settings.notifications.title")}
      note={t("settings.notifications.description")}
    >
      {body}
    </SettingsSection>
  );
}
