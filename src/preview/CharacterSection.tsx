import { useState } from "react";
import { ButtonGroup, ButtonGroupItem } from "../components/button";
import {
  CHARACTER_STATES,
  type CharacterState,
  EulenCharacter,
} from "../components/eulen-character";
import { TurnStatus } from "../components/message";
import type { MessageId } from "./messages";
import { Section, Specimen, useT } from "./Specimen";

const STATE_NAMES = {
  idle: "character.state.idle",
  waiting: "character.state.waiting",
  thinking: "character.state.thinking",
  working: "character.state.working",
  listening: "character.state.listening",
  completed: "character.state.completed",
  sleeping: "character.state.sleeping",
  failed: "character.state.failed",
} as const satisfies Record<CharacterState, MessageId>;

/** The character as a card's or an announcement's media: centred on the media's own fill. */
export function CharacterMedia({ state }: { state: CharacterState }) {
  return (
    <div className="pg-character-media">
      <EulenCharacter state={state} size="small" />
    </div>
  );
}

/** One character moved from state to state, to see each transition taken up from where it is. */
function Transitions() {
  const t = useT();
  const [state, setState] = useState<CharacterState>("idle");
  return (
    <div className="pg-character-stage">
      <EulenCharacter state={state} size="large" ambient="loop" />
      <ButtonGroup size="sm" aria-label={t("character.transitions.choose")}>
        {CHARACTER_STATES.map((each) => (
          <ButtonGroupItem key={each} selected={state === each} onClick={() => setState(each)}>
            {t(STATE_NAMES[each])}
          </ButtonGroupItem>
        ))}
      </ButtonGroup>
    </div>
  );
}

export function CharacterSection() {
  const t = useT();
  return (
    <Section id="character" title="section.character.title" lead="section.character.lead">
      <Specimen
        title="character.transitions"
        caption="character.transitions.caption"
        layout="stack"
      >
        <Transitions />
      </Specimen>
      <Specimen title="character.states" caption="character.states.caption">
        {CHARACTER_STATES.map((state) => (
          <figure key={state} className="pg-character-cell">
            <EulenCharacter state={state} size="medium" />
            <figcaption>{t(STATE_NAMES[state])}</figcaption>
          </figure>
        ))}
      </Specimen>
      <Specimen title="character.sizes" caption="character.sizes.caption">
        <EulenCharacter state="idle" size="inline" />
        <EulenCharacter state="idle" size="small" />
        <EulenCharacter state="idle" size="medium" />
        <EulenCharacter state="idle" size="large" />
      </Specimen>
      <Specimen title="character.status" caption="character.status.caption" layout="stack">
        <TurnStatus label={t("demo.character.thinking")} character="thinking" />
        <TurnStatus label={t("demo.character.working")} character="working" />
      </Specimen>
    </Section>
  );
}
