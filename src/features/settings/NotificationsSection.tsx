import { useId } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { Switch } from "../../components/switch";
import { TimePicker } from "../../components/time-picker";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";
import { useCapabilities } from "../capabilities";
import { failureToast } from "../chat/failures";
import { useMe, useSetAccountPreference } from "../preferences";
import {
  type NotificationChannel,
  type PreferenceChange,
  useNotificationPreferences,
  useSetNotificationPreference,
} from "./notifications";
import { SettingsBlock, SettingsChapter, useT } from "./parts";

/**
 * The kinds of notification, by the names the emails' footers use (components/AuthEmail.md §7.2), in
 * this order.
 */
const CATEGORIES: readonly { id: string; name: MessageId }[] = [
  { id: "usage_window", name: "settings.notifications.category.usage_window" },
  { id: "billing", name: "settings.notifications.category.billing" },
  { id: "streak_milestone", name: "settings.notifications.category.streak_milestone" },
  { id: "study_reminder", name: "settings.notifications.category.study_reminder" },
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
 * One kind of notification: its name, then a switch for each place. A group named by the kind, so each
 * switch is read with it ("Usage window, In Eulen"). The place's name is the switch's own label: drawn
 * beside it in narrow space, where pressing the words turns the switch as any label does, and kept for
 * assistive technology alone in wide space, where it stands once above the column (settings.css).
 */
function Kind({
  name,
  setting,
  onChange,
}: {
  name: string;
  setting: Record<NotificationChannel, boolean>;
  onChange: (channel: NotificationChannel, enabled: boolean) => void;
}) {
  const t = useT();
  const nameId = useId();
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset cannot be a subgrid row in every supported browser, and the group needs no form semantics of its own
    <div className="eulen-settings-notify-row" role="group" aria-labelledby={nameId}>
      <span className="eulen-settings-notify-name" id={nameId}>
        {name}
      </span>
      {CHANNELS.map((channel) => (
        <div key={channel.id} className="eulen-settings-notify-cell">
          <Switch
            className="eulen-settings-notify-switch"
            label={<span className="eulen-settings-notify-channel">{t(channel.name)}</span>}
            checked={setting[channel.id]}
            onCheckedChange={(enabled) => onChange(channel.id, enabled)}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * When to be reminded to study (S17): a time on the student's own clock, saved at once, with a way to
 * turn it off once one is chosen. On every plan.
 */
function Reminder({ time, hasTimeZone }: { time: string | null; hasTimeZone: boolean }) {
  const t = useT();
  const setTime = useSetAccountPreference("study_reminder_time");
  return (
    <>
      <TimePicker
        label={t("settings.notifications.category.study_reminder")}
        description={t(
          hasTimeZone
            ? "settings.notifications.reminder.description"
            : "settings.notifications.reminder.noTimezone",
        )}
        disabled={!hasTimeZone}
        value={time}
        onValueChange={setTime}
      />
      {time === null ? null : (
        <div className="eulen-settings-actions">
          <Button variant="outline" size="sm" onClick={() => setTime(null)}>
            {t("settings.notifications.reminder.off")}
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * What Eulen notifies the student about, and where (23-settings-account.md §4.5): for each kind the plan
 * can produce (S9) and they have asked for, a switch for Eulen's own notifications and one for email (S10), each saved at once.
 * Its own chapter, linked to as `/settings#notifications` (the notification centre's way here).
 */
export function NotificationsSection() {
  const t = useT();
  const intl = useIntl();
  const preferences = useNotificationPreferences();
  const setPreference = useSetNotificationPreference();
  const capabilities = useCapabilities();
  const plan = capabilities.data?.capabilities;
  const me = useMe().data;
  const reminder = me?.study_reminder_time;

  /** Whether this kind of notification can be sent to them at all: absent otherwise, never greyed. */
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
      case "study_reminder":
        return reminder !== null && reminder !== undefined;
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
    body = (
      <div className="eulen-settings-notify">
        {/* Drawn once above the columns in wide space; each switch already carries its place's name. */}
        <div className="eulen-settings-notify-head" aria-hidden="true">
          <span />
          {CHANNELS.map((channel) => (
            <span key={channel.id}>{t(channel.name)}</span>
          ))}
        </div>
        {CATEGORIES.filter((category) => produced(category.id)).flatMap((category) => {
          const setting = preferences.data.find((each) => each.category === category.id);
          if (setting === undefined) return [];
          return [
            <Kind
              key={category.id}
              name={t(category.name)}
              setting={setting}
              onChange={(channel, enabled) => save({ category: category.id, channel, enabled })}
            />,
          ];
        })}
      </div>
    );
  }

  return (
    <SettingsChapter
      id="notifications"
      ready={(preferences.data !== undefined && plan !== undefined) || failed}
    >
      <SettingsBlock>
        {me === undefined || reminder === undefined ? null : (
          <Reminder time={reminder} hasTimeZone={me.timezone !== null} />
        )}
        {body}
        <p className="eulen-settings-said">{t("settings.notifications.always")}</p>
      </SettingsBlock>
    </SettingsChapter>
  );
}
