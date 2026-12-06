import {
  DeepResearchControl,
  type SkillCategory,
  SkillsControl,
  ThinkingControl,
  type ThinkingLevel,
} from "../../components/composer-controls";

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
}

/**
 * The capabilities beside the composer (20-chat.md §5.5): Thinking, Deep research and Skills. Their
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
}: ComposerCapabilitiesProps) {
  return (
    <>
      <ThinkingControl levels={levels} value={level} onValueChange={onLevelChange} />
      <DeepResearchControl
        state={research}
        onStart={onStartResearch}
        open={researchOpen}
        onOpenChange={onResearchOpenChange}
      />
      {categories.length > 0 ? (
        <SkillsControl categories={categories} value={skills} onValueChange={onSkillChange} />
      ) : null}
    </>
  );
}
