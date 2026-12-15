import { MorphText } from "../morph-text";

export interface TurnStatusProps {
  /**
   * What Eulen is doing now, in the student's terms ("Searching sources", "Reading your file"), from
   * the caller. Never an internal system's name (CLAUDE.md §6).
   */
  label: string;
}

/**
 * The chat's status line while a turn prepares and answers (12-design-system.md §8, "Chat status
 * line"): its words morph in place from one phrase to the next, only the changed words moving, under
 * the pending shimmer, which runs for as long as the turn the student started does. Silent: the turn
 * sounds once, when it ends. Read politely, as one plain string, when the phrase changes.
 */
export function TurnStatus({ label }: TurnStatusProps) {
  return (
    <output className="eulen-turn-status" dir="auto">
      <MorphText text={label} shimmer />
    </output>
  );
}
