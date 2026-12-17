import { useState } from "react";
import { Radio, RadioGroup } from "../../components/radio";
import type { MessageId } from "../../lib/i18n/messages";
import { type PresenceMode, usePresenceMode, useSetPresenceMode } from "../people";
import type { Me } from "../preferences";
import { SettingsBlock, useT } from "./parts";

const MODES: { value: PresenceMode; label: MessageId; description: MessageId }[] = [
  {
    value: "automatic",
    label: "presence.mode.automatic",
    description: "presence.mode.automatic.description",
  },
  { value: "busy", label: "presence.mode.busy", description: "presence.mode.busy.description" },
  {
    value: "invisible",
    label: "presence.mode.invisible",
    description: "presence.mode.invisible.description",
  },
];

/**
 * How the student appears to the people they study with (23-settings-account.md §4.4, S8;
 * components/Avatar.md §Presence): saved at once; a refusal puts the choice back and says so under it.
 */
export function PresenceSection({ me }: { me: Me }) {
  const t = useT();
  const live = usePresenceMode();
  const { setMode, pending } = useSetPresenceMode();
  const [chosen, setChosen] = useState<PresenceMode | null>(null);
  const [failed, setFailed] = useState(false);
  const mode = chosen ?? live ?? me.presence_mode;
  return (
    <SettingsBlock title={t("settings.presence.title")}>
      <RadioGroup
        legend={t("presence.mode.label")}
        // Cards: each way of appearing has a line saying what others then see.
        variant="cards"
        value={mode}
        disabled={pending}
        onValueChange={(value) => {
          const option = MODES.find((each) => each.value === value);
          if (option === undefined) return;
          setFailed(false);
          setChosen(option.value);
          setMode(option.value).then(
            () => setChosen(null),
            () => {
              setChosen(null);
              setFailed(true);
            },
          );
        }}
        {...(failed ? { error: t("presence.mode.failed") } : {})}
      >
        {MODES.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            label={t(option.label)}
            description={t(option.description)}
          />
        ))}
      </RadioGroup>
    </SettingsBlock>
  );
}
