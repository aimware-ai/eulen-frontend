import { useSyncExternalStore } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Spinner } from "../../components/spinner/Spinner";
import { Switch } from "../../components/switch";
import type { MessageId } from "../../lib/i18n/messages";
import { reduceMotionSetting, subscribeMotionPreference } from "../../lib/motion/preference";
import { soundsEnabled, subscribeSoundPreference } from "../../lib/sound/preference";
import { useMe, useSetPreference } from "./usePreferences";
import "./preference-switches.css";

/**
 * Settings → Preferences' two presentation switches, "Sounds" (15-sound.md §6, D4) and "Reduce motion"
 * (09-motion.md §5, D10), for the signed-in account. Needs an `ApiProvider` above it, and
 * `useAccountPreferences` mounted for the signed-in account.
 *
 * - **Loading:** until `GET /v1/me` answers, a status line says so. The switches are not drawn yet,
 *   because the values this device holds may not be the account's.
 * - **Failed to load:** what happened, a next step and "Try again", as the Data Table's failed load does.
 * - **Loaded:** each switch shows the value that applies now and changes it at once; the account keeps it
 *   (`useSetPreference`).
 */
export function PreferenceSwitches() {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const me = useMe();
  const set = useSetPreference();
  const sounds = useSyncExternalStore(subscribeSoundPreference, soundsEnabled);
  const reduceMotion = useSyncExternalStore(subscribeMotionPreference, reduceMotionSetting);

  if (me.data === undefined && me.isError) {
    return (
      <div className="eulen-preferences-state" role="alert">
        <p className="eulen-preferences-state-title">{t("preferences.loadFailed.title")}</p>
        <p className="eulen-preferences-state-description">
          {t("preferences.loadFailed.description")}
        </p>
        <Button variant="outline" size="sm" onClick={() => void me.refetch()}>
          {t("preferences.failed.retry")}
        </Button>
      </div>
    );
  }

  if (me.data === undefined) {
    return (
      <output className="eulen-preferences-state">
        <Spinner />
        {t("preferences.loading")}
      </output>
    );
  }

  return (
    <>
      <Switch
        label={t("preferences.sounds.label")}
        description={t("preferences.sounds.description")}
        checked={sounds}
        onCheckedChange={(next) => set("sounds_enabled", next)}
      />
      <Switch
        label={t("preferences.reduceMotion.label")}
        description={t("preferences.reduceMotion.description")}
        checked={reduceMotion}
        onCheckedChange={(next) => set("reduce_motion", next)}
      />
    </>
  );
}
