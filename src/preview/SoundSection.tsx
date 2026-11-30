import { useEffect, useState } from "react";
import { ButtonGroup, ButtonGroupItem } from "../components/button";
import { CUES, type Cue, EULEN_MATERIAL, MATERIALS, type Material } from "../lib/sound/cues";
import { cue, setSoundMaterial, TYPING_FIELD_PROPS } from "../lib/sound/sound";
import type { MessageId } from "../lib/i18n/messages";
import { Row, Section, Specimen, useT } from "./Specimen";

const CUE_LABEL: Record<Cue, MessageId> = {
  tap: "sound.cue.tap",
  type: "sound.cue.type",
  select: "sound.cue.select",
  toggle: "sound.cue.toggle",
  open: "sound.cue.open",
  close: "sound.cue.close",
  navigate: "sound.cue.navigate",
  success: "sound.cue.success",
  warning: "sound.cue.warning",
  error: "sound.cue.error",
  loading: "sound.cue.loading",
  ready: "sound.cue.ready",
  attention: "sound.cue.attention",
  count: "sound.cue.count",
};

const MATERIAL_LABEL: Record<Material, MessageId> = {
  default: "sound.material.default",
  mech: "sound.material.mech",
  bubble: "sound.material.bubble",
  press: "sound.material.press",
};

/** Cues whose sound turns around when the interaction goes the other way. */
const DIRECTIONAL: ReadonlySet<Cue> = new Set<Cue>(["select", "toggle", "navigate", "count"]);

const EMPHASES = [
  { value: "subtle", label: "sound.emphasis.subtle" },
  { value: "normal", label: "sound.emphasis.normal" },
  { value: "strong", label: "sound.emphasis.strong" },
] as const;

/** How long the playground's `count` roll runs, as an animated number would pass it. */
const COUNT_MS = 900;

function CueRow({ name }: { name: Cue }) {
  const t = useT();
  return (
    <Row label={t(CUE_LABEL[name])}>
      <ButtonGroup size="sm" aria-label={t(CUE_LABEL[name])}>
        {EMPHASES.map(({ value, label }) => (
          <ButtonGroupItem
            key={value}
            onClick={(event) => {
              // The audition plays the cue itself, in place of the button's own press.
              event.preventDefault();
              cue(name, { emphasis: value, duration: COUNT_MS });
            }}
          >
            {t(label)}
          </ButtonGroupItem>
        ))}
        {DIRECTIONAL.has(name) ? (
          <ButtonGroupItem
            onClick={(event) => {
              event.preventDefault();
              cue(name, { direction: "back", duration: COUNT_MS });
            }}
          >
            {t("sound.back")}
          </ButtonGroupItem>
        ) : null}
      </ButtonGroup>
    </Row>
  );
}

export function SoundSection() {
  const t = useT();
  const [material, setMaterial] = useState<Material>(EULEN_MATERIAL);

  // The comparison lasts as long as the playground: leaving it restores Eulen's material.
  useEffect(() => {
    setSoundMaterial(material);
  }, [material]);
  useEffect(() => () => setSoundMaterial(EULEN_MATERIAL), []);

  return (
    <Section id="sound" title="section.sound.title" lead="section.sound.lead">
      <Specimen title="sound.material" caption="sound.material.caption">
        <ButtonGroup aria-label={t("sound.material")}>
          {MATERIALS.map((value) => (
            <ButtonGroupItem
              key={value}
              selected={material === value}
              onClick={() => setMaterial(value)}
            >
              {t(MATERIAL_LABEL[value])}
            </ButtonGroupItem>
          ))}
        </ButtonGroup>
      </Specimen>

      <Specimen title="sound.cues" caption="sound.cues.caption" layout="stack">
        {CUES.map((name) => (
          <CueRow key={name} name={name} />
        ))}
      </Specimen>

      <Specimen title="sound.typing" caption="sound.typing.caption">
        <label className="pg-field">
          <span>{t("sound.typing.label")}</span>
          <textarea {...TYPING_FIELD_PROPS} rows={3} dir="auto" />
        </label>
      </Specimen>
      <p className="pg-hint">{t("sound.note")}</p>
    </Section>
  );
}
