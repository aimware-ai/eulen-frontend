import { EulenCharacter } from "../eulen-character";
import { MorphText } from "../morph-text";

/** What a turn is doing before its first word, for the character beside the words (17-character.md §9). */
export type TurnActivity = "thinking" | "working";

export interface TurnStatusProps {
  /**
   * What Eulen is doing now, in the student's terms ("Searching sources", "Reading your file"), from
   * the caller. Never an internal system's name (CLAUDE.md §6).
   */
  label: string;
  /**
   * The character at the line's start: `thinking` while the turn is sent and prepared, `working` while
   * it reads the student's files or finds sources. Without it, the words alone.
   */
  character?: TurnActivity | undefined;
}

/**
 * The chat's status line while a turn prepares and answers (12-design-system.md §8, "Chat status
 * line"): Eulen's character at the inline size, in the state the turn is in, then the words, which
 * morph in place from one phrase to the next under the pending shimmer, running for as long as the turn
 * the student started does; the character's motion runs as long, for the same reason (17-character.md
 * §5.2). Silent: the turn sounds once, when it ends. Read politely, as one plain string, when the phrase
 * changes; the character is decorative, the words say it.
 */
export function TurnStatus({ label, character }: TurnStatusProps) {
  return (
    <output className="eulen-turn-status" dir="auto">
      {character === undefined ? null : (
        <EulenCharacter
          className="eulen-turn-status-character"
          state={character}
          size="inline"
          ambient="loop"
        />
      )}
      <MorphText text={label} shimmer />
    </output>
  );
}
