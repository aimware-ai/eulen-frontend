import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { Switch, SwitchGroup } from "../../components/switch";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";
import { useCapabilities } from "../capabilities";
import { failureToast } from "../chat/failures";
import {
  type NotificationChannel,
  type PreferenceChange,
  useNotificationPreferences,
  useSetNotificationPreference,
} from "./notifications";
import { SettingsSection, useT } from "./parts";
import { useIntl } from "react-intl";

/**
 * The kinds of notification, by the names the emails' footers use (components/AuthEmail.md §7.2), in
 * this order.
 */
const CATEGORIES: readonly { id: string; name: MessageId }[] = [
  { id: "usage_window", name: "settings.notifications.category.usage_window" },
  { id: "billing", name: "settings.notifications.category.billing" },
  { id: "streak_milestone", name: "settings.notifications.category.streak_milestone" },
  { id: "weekly_recap", name: "settings.notifications.category.weekly_recap" },
  { id: "agent_task_result", name: "settings.notifications.category.agent_task_result" },
  { id: "council_ready", name: "settings.notifications.category.council_ready" },
];

/** Each kind's two places, in this order: Eulen's own notifications, then email. */
const CHANNELS: readonly { id: NotificationChannel; name: MessageId }[] = [
  { id: "in_app", name: "settings.notifications.channel.in_app" },
  { id: "email", name: "settings.notifications.channel.email" },
];

/**
 * What Eulen notifies the student about, and where (23-settings-account.md §4.5): for each kind the plan
 * can produce (S9), a switch for Eulen's own notifications and one for email (S10), each saved at once.
 * Linked to as `/settings#notifications` (the notification centre's way here).
 */
export function NotificationsSection() {
  const t = useT();
  const intl = useIntl();
  const preferences = useNotificationPreferences();
  const setPreference = useSetNotificationPreference();
  const capabilities = useCapabilities();
  const plan = capabilities.data?.capabilities;

  /** Whether the plan can produce this kind of notification at all: absent otherwise, never greyed. */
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

  const failed =
    (preferences.data === undefined && preferences.isError) ||
    (plan === undefined && capabilities.isError);
  let body;
  if (failed) {
    // Which kinds the plan can produce is read with the plan: either failing with nothing yet read leaves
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
    const save = (change: PreferenceChange) =>
      setPreference.mutate(change, {
        onError: (error) =>
          toast(
            failureToast(
              error,
              intl,
              t("settings.notifications.failed"),
              error instanceof ApiError && error.retryable ? () => save(change) : null,
              `notifications-${change.category}-${change.channel}`,
            ),
          ),
      });
    body = CATEGORIES.filter((category) => produced(category.id)).flatMap((category) => {
      const setting = preferences.data.find((each) => each.category === category.id);
      if (setting === undefined) return [];
      return [
        <SwitchGroup key={category.id} legend={t(category.name)} orientation="horizontal">
          {CHANNELS.map((channel) => (
            <Switch
              key={channel.id}
              label={t(channel.name)}
              checked={setting[channel.id]}
              onCheckedChange={(enabled) =>
                save({ category: category.id, channel: channel.id, enabled })
              }
            />
          ))}
        </SwitchGroup>,
      ];
    });
  }

  return (
    <SettingsSection
      title={t("settings.notifications.title")}
      note={t("settings.notifications.description")}
      anchor="notifications"
      ready={(preferences.data !== undefined && plan !== undefined) || failed}
    >
      {body}
    </SettingsSection>
  );
}
