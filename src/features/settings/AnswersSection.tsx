import { useRef } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Select, type SelectOption } from "../../components/select";
import { Switch } from "../../components/switch";
import { useCapabilities } from "../capabilities";
import { deviceTimeZone, type Me, useSetAccountPreference } from "../preferences";
import { SettingsBlock, SettingsRow, useT } from "./parts";

/**
 * The levels the deployment offers, in its order, with the composer's words for each (20-chat.md §10,
 * R2): a level without words shows its identifier; one outside the plan is shown locked (C9).
 */
function useLevelOptions(permitted: readonly string[], levels: readonly string[]): SelectOption[] {
  const intl = useIntl();
  const t = useT();
  return levels.map((id) => {
    const key = `composerControls.thinking.level.${id}`;
    const known = intl.messages[key] !== undefined;
    const locked = !permitted.includes(id);
    return {
      value: id,
      label: known ? intl.formatMessage({ id: key }) : id,
      ...(locked
        ? { disabled: true, description: t("settings.thinking.locked") }
        : known
          ? { description: intl.formatMessage({ id: `${key}.description` }) }
          : {}),
    };
  });
}

/** A time zone in the reader's words ("Eastern European Time"), with its IANA name beside it. */
function zoneName(zone: string, locale: string): string {
  try {
    const part = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "longGeneric" })
      .formatToParts(new Date())
      .find((each) => each.type === "timeZoneName");
    return part === undefined ? zone : `${part.value} (${zone})`;
  } catch {
    return zone;
  }
}

/**
 * How Eulen answers (23-settings-account.md §4.3): how much it thinks first, Council's own level where
 * the plan has Council, whether it may search the web, whether what the allowance cannot hold waits for
 * it, and the account's time zone. Each saves at once.
 */
export function AnswersSection({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const capabilities = useCapabilities().data;
  const setThinking = useSetAccountPreference("reasoning_default");
  const setCouncilThinking = useSetAccountPreference("council_reasoning_default");
  const setWebSearch = useSetAccountPreference("web_search_enabled");
  const webSearch = useRef<HTMLInputElement>(null);
  const setTimeZone = useSetAccountPreference("timezone");
  const setAutoResume = useSetAccountPreference("auto_resume");
  const options = useLevelOptions(
    capabilities?.capabilities.reasoning_levels ?? [],
    capabilities?.reasoning.levels ?? [],
  );
  const device = deviceTimeZone();

  return (
    <SettingsBlock title={t("settings.answers.title")}>
      {capabilities === undefined ? null : (
        // The two levels side by side where there is room, and where the plan has Council; each as
        // wide as its place, however narrow (a select of its own width would not fit a small screen
        // at large text).
        <div className="eulen-settings-fields">
          <Select
            label={t("settings.thinking.label")}
            description={t("settings.thinking.description")}
            fullWidth
            options={options}
            value={me.reasoning_default}
            onValueChange={(value) => {
              if (value !== null && value !== me.reasoning_default) setThinking(value);
            }}
          />
          {capabilities.capabilities.council ? (
            <Select
              label={t("settings.councilThinking.label")}
              fullWidth
              options={options}
              value={me.council_reasoning_default}
              onValueChange={(value) => {
                if (value !== null && value !== me.council_reasoning_default) {
                  setCouncilThinking(value);
                }
              }}
            />
          ) : null}
        </div>
      )}
      <Switch
        label={t("settings.webSearch.label")}
        description={t("settings.webSearch.description")}
        checked={me.web_search_enabled}
        onCheckedChange={(checked) => setWebSearch(checked)}
        inputRef={webSearch}
      />
      {typeof me.web_search_on_from === "string" ? (
        <div className="eulen-settings-row">
          <p className="eulen-settings-said">
            {t("settings.webSearch.turnsOn", {
              date: intl.formatDate(`${me.web_search_on_from}T00:00:00Z`, {
                dateStyle: "long",
                timeZone: "UTC",
              }),
            })}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              // Off already, and now by their choice: the line goes once it is saved, and this button
              // with it, so focus goes to the switch that says so.
              setWebSearch(false);
              webSearch.current?.focus();
            }}
          >
            {t("settings.webSearch.keepOff")}
          </Button>
        </div>
      ) : null}
      {me.auto_resume === undefined ? null : (
        <Switch
          label={t("settings.autoResume.label")}
          description={t("settings.autoResume.description")}
          checked={me.auto_resume}
          onCheckedChange={(checked) => setAutoResume(checked)}
        />
      )}
      <SettingsRow
        label={t("settings.timezone.label")}
        value={
          me.timezone === null ? (
            t("settings.timezone.none")
          ) : (
            <bdi>{zoneName(me.timezone, intl.locale)}</bdi>
          )
        }
        action={
          device === null || device === me.timezone ? undefined : (
            <Button variant="outline" size="sm" onClick={() => setTimeZone(device)}>
              {t("settings.timezone.useDevice", { zone: zoneName(device, intl.locale) })}
            </Button>
          )
        }
      />
      <p className="eulen-settings-said">{t("settings.timezone.description")}</p>
    </SettingsBlock>
  );
}
