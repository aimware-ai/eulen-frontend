import { Check, Volume2, VolumeX, X } from "lucide-react";
import { type FormEvent, useState, useSyncExternalStore } from "react";
import { Button } from "../components/button";
import { SWITCH_SIZES, Switch, SwitchGroup, type SwitchSize } from "../components/switch";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import {
  deviceReduceMotion,
  setDeviceReduceMotion,
  subscribeMotionPreference,
} from "../lib/motion/preference";
import {
  deviceSoundsEnabled,
  setDeviceSoundsEnabled,
  subscribeSoundPreference,
} from "../lib/sound/preference";
import { cue } from "../lib/sound/sound";
import { PreferenceSwitches, useAccountPreferences } from "../features/preferences";
import { SIZE_LABEL } from "./ButtonSections";
import { Connection } from "./Connection";
import { Row, Section, Specimen, useT } from "./Specimen";

const SWITCH_SIZE_LABEL: Record<SwitchSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

/** The device's real sound preference, the same one the playground's settings bar holds. */
function SoundsSwitch() {
  const t = useT();
  const on = useSyncExternalStore(subscribeSoundPreference, deviceSoundsEnabled);
  return (
    <Switch
      label={t("demo.sounds.label")}
      checked={on}
      onCheckedChange={(next) => setDeviceSoundsEnabled(next)}
      checkedIcon={<Volume2 strokeWidth={2.5} />}
      uncheckedIcon={<VolumeX strokeWidth={2.5} />}
    />
  );
}

/** The device's real "Reduce motion" setting (09-motion.md §5), the same one the settings bar holds. */
function ReduceMotionSwitch() {
  const t = useT();
  const on = useSyncExternalStore(subscribeMotionPreference, deviceReduceMotion);
  return (
    <Switch
      label={t("preferences.reduceMotion.label")}
      description={t("preferences.reduceMotion.description")}
      checked={on}
      onCheckedChange={(next) => setDeviceReduceMotion(next)}
    />
  );
}

/** Reads the account's preferences for as long as it is connected, as the signed-in app will. */
function AccountPreferences() {
  useAccountPreferences();
  return (
    <div className="pg-narrow" data-testid="connected-preferences">
      <PreferenceSwitches />
    </div>
  );
}

/** The page holds the state: the card shows its answer only while the switch is on. */
function AnswerCard() {
  const t = useT();
  const [shown, setShown] = useState(false);
  return (
    <div className="pg-narrow">
      <Switch label={t("demo.answers.label")} checked={shown} onCheckedChange={setShown} />
      <div className="pg-flashcard">
        <p className="pg-flashcard-question">{t("demo.card.question")}</p>
        <p className="pg-hint" aria-live="polite">
          {shown ? t("demo.card.answer") : t("demo.card.hidden")}
        </p>
      </div>
    </div>
  );
}

/** Switches sent with a form: at least one email must stay on, checked when the form is sent. */
function PrivacyForm() {
  const t = useT();
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const emails = new FormData(event.currentTarget).getAll("emails");
    if (emails.length === 0) {
      setError(t("demo.emails.required"));
      cue("error", { emphasis: "subtle" });
      event.currentTarget
        .querySelector<HTMLElement>('[role="switch"]:not([aria-disabled])')
        ?.focus();
      return;
    }
    setError(undefined);
    toast({ status: "success", title: t("demo.privacy.saved") });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <Switch
        label={t("demo.privacy.history")}
        description={t("demo.privacy.history.description")}
        name="history"
        defaultChecked
      />
      <SwitchGroup legend={t("demo.emails.legend")} name="emails" {...(error ? { error } : {})}>
        <Switch
          label={t("demo.emails.replies")}
          value="replies"
          defaultChecked
          onCheckedChange={() => setError(undefined)}
        />
        <Switch
          label={t("demo.emails.weekly")}
          value="weekly"
          onCheckedChange={() => setError(undefined)}
        />
      </SwitchGroup>
      <Button type="submit" variant="primary">
        {t("demo.privacy.save")}
      </Button>
    </form>
  );
}

export function SwitchSection() {
  const t = useT();
  return (
    <Section id="switch" title="section.switch.title" lead="section.switch.lead">
      <Specimen title="switch.default">
        <Switch
          label={t("demo.reminders.label")}
          description={t("demo.reminders.description")}
          defaultChecked
        />
      </Specimen>

      <Specimen title="switch.sizes" layout="stack">
        {SWITCH_SIZES.map((size) => (
          <Row key={size} label={t(SWITCH_SIZE_LABEL[size])}>
            <Switch size={size} label={t("demo.reminders.label")} defaultChecked />
            <Switch size={size} aria-label={t("demo.reminders.label")} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="switch.icons" caption="switch.icons.caption">
        <SoundsSwitch />
        <Switch
          label={t("demo.answers.label")}
          checkedIcon={<Check strokeWidth={3} />}
          uncheckedIcon={<X strokeWidth={3} />}
        />
      </Specimen>

      <Specimen title="switch.preference" caption="switch.preference.caption">
        <ReduceMotionSwitch />
      </Specimen>

      <Specimen title="switch.connected" caption="switch.connected.caption">
        <Connection connect="switch.connected.connect">
          <AccountPreferences />
        </Connection>
      </Specimen>

      <Specimen title="switch.group" caption="switch.group.caption">
        <SwitchGroup legend={t("demo.emails.legend")} description={t("demo.emails.description")}>
          <Switch label={t("demo.emails.replies")} defaultChecked />
          <Switch label={t("demo.emails.weekly")} defaultChecked />
          <Switch label={t("demo.emails.shared")} />
        </SwitchGroup>
      </Specimen>

      <Specimen title="switch.labelPosition" caption="switch.labelPosition.caption" layout="stack">
        <Row label={t("checkbox.labelPosition.end")}>
          <Switch label={t("demo.reminders.label")} defaultChecked />
        </Row>
        <Row label={t("checkbox.labelPosition.start")}>
          <Switch label={t("demo.reminders.label")} labelPosition="start" defaultChecked />
        </Row>
      </Specimen>

      <Specimen title="switch.states" layout="stack">
        <Row label={t("switch.state.off")}>
          <Switch label={t("demo.reminders.label")} />
        </Row>
        <Row label={t("switch.state.on")}>
          <Switch label={t("demo.reminders.label")} defaultChecked />
        </Row>
        <Row label={t("field.state.disabled")}>
          <Switch label={t("demo.reminders.label")} disabled />
        </Row>
        <Row label={t("switch.state.disabledOn")}>
          <Switch label={t("demo.reminders.label")} disabled defaultChecked />
        </Row>
        <Row label={t("field.state.readOnly")}>
          <Switch label={t("demo.reminders.label")} readOnly />
        </Row>
        <Row label={t("switch.state.readOnlyOn")}>
          <Switch label={t("demo.reminders.label")} readOnly defaultChecked />
        </Row>
        <Row label={t("field.state.invalid")}>
          <Switch label={t("demo.emails.weekly")} error={t("demo.emails.required")} />
        </Row>
        <Row label={t("switch.state.unlabelled")}>
          <Switch aria-label={t("demo.reminders.label")} defaultChecked />
        </Row>
      </Specimen>

      <Specimen title="switch.controlled" caption="switch.controlled.caption">
        <AnswerCard />
      </Specimen>

      <Specimen title="switch.form" caption="switch.form.caption">
        <PrivacyForm />
      </Specimen>
    </Section>
  );
}
