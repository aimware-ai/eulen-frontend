import {
  CouncilControl,
  DeepResearchConfirm,
  DeepResearchControl,
  type SkillCategory,
  SkillsControl,
  ThinkingControl,
  type ThinkingLevel,
} from "../../components/composer-controls";
import { SourcePicker, type SourcePickerProps } from "../../components/source-picker";

/** What the next message is sent with, beside Send: a plain message, Deep research or Council. */
export type SendWith = "message" | "research" | "council";

export interface ComposerCapabilitiesProps {
  levels: readonly ThinkingLevel[];
  level: string;
  onLevelChange: (level: string) => void;
  research: "available" | "locked";
  council: "available" | "locked";
  sendWith: SendWith;
  onSendWithChange: (sendWith: SendWith) => void;
  /** Deep research's confirmation, opened by a send with it on or by an answer's "Go deeper". */
  researchOpen: boolean;
  onResearchOpenChange: (open: boolean) => void;
  onStartResearch: () => Promise<unknown>;
  /** Where "See plans" leads from a locked level or capability (21-plans-usage-billing-architecture.md §12). */
  onSeePlans: () => void;
}

/**
 * How the answer is made, after Attach (20-chat.md §5.5, §19): Thinking, then Deep research and
 * Council, which the next message can be sent with, one at a time. Their menus and dialog load in their
 * own chunk, just after the composer paints, so they stay out of the first signed-in page's JavaScript
 * (FRONTEND_TECH_STACK.md §8.1 D).
 */
export function ComposerCapabilities({
  levels,
  level,
  onLevelChange,
  research,
  council,
  sendWith,
  onSendWithChange,
  researchOpen,
  onResearchOpenChange,
  onStartResearch,
  onSeePlans,
}: ComposerCapabilitiesProps) {
  return (
    <>
      <ThinkingControl
        levels={levels}
        value={level}
        onValueChange={onLevelChange}
        onSeePlans={onSeePlans}
      />
      <DeepResearchControl
        state={research}
        active={sendWith === "research"}
        onActiveChange={(on) => onSendWithChange(on ? "research" : "message")}
        onSeePlans={onSeePlans}
      />
      <CouncilControl
        state={council}
        active={sendWith === "council"}
        onActiveChange={(on) => onSendWithChange(on ? "council" : "message")}
        onSeePlans={onSeePlans}
      />
      <DeepResearchConfirm
        open={researchOpen}
        onOpenChange={onResearchOpenChange}
        onStart={onStartResearch}
      />
    </>
  );
}

export interface ComposerChoicesProps {
  categories: readonly SkillCategory[];
  skills: Readonly<Record<string, string | null>>;
  onSkillChange: (category: string, skill: string | null) => void;
  /** What the next answer comes from (20-chat.md §18). */
  sources: SourcePickerProps;
}

/**
 * What goes with the message, at the end of the bar beside Send (20-chat.md §5.5): Skills, then
 * Sources, the last choices made before sending. In the same chunk as the capabilities.
 */
export function ComposerChoices({
  categories,
  skills,
  onSkillChange,
  sources,
}: ComposerChoicesProps) {
  return (
    <>
      {categories.length > 0 ? (
        <SkillsControl categories={categories} value={skills} onValueChange={onSkillChange} />
      ) : null}
      <SourcePicker {...sources} />
    </>
  );
}
