import {
  DeepResearchControl,
  type SkillCategory,
  SkillsControl,
  ThinkingControl,
  type ThinkingLevel,
} from "../../components/composer-controls";
import { SourcePicker, type SourcePickerProps } from "../../components/source-picker";

export interface ComposerCapabilitiesProps {
  levels: readonly ThinkingLevel[];
  level: string;
  onLevelChange: (level: string) => void;
  research: "available" | "locked";
  onStartResearch: () => Promise<unknown>;
  researchOpen: boolean;
  onResearchOpenChange: (open: boolean) => void;
  categories: readonly SkillCategory[];
  skills: Readonly<Record<string, string | null>>;
  onSkillChange: (category: string, skill: string | null) => void;
  /** Where "See plans" leads from a locked level or capability (21-plans-usage-billing-architecture.md §12). */
  onSeePlans: () => void;
  /** What the next answer comes from (20-chat.md §18): after Skills, the last control. */
  sources: SourcePickerProps;
}

/**
 * The capabilities beside the composer (20-chat.md §5.5, §18): Thinking, Deep research, Skills and
 * Sources. Their
 * menus and dialog load in their own chunk, just after the composer paints, so they stay out of the
 * first signed-in page's JavaScript (FRONTEND_TECH_STACK.md §8.1 D); they join the bar after Attach,
 * where nothing else moves for them.
 */
export function ComposerCapabilities({
  levels,
  level,
  onLevelChange,
  research,
  onStartResearch,
  researchOpen,
  onResearchOpenChange,
  categories,
  skills,
  onSkillChange,
  onSeePlans,
  sources,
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
        onSeePlans={onSeePlans}
        onStart={onStartResearch}
        open={researchOpen}
        onOpenChange={onResearchOpenChange}
      />
      {categories.length > 0 ? (
        <SkillsControl categories={categories} value={skills} onValueChange={onSkillChange} />
      ) : null}
      <SourcePicker {...sources} />
    </>
  );
}
