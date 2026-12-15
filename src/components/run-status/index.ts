export { ResearchSuggestion, type ResearchSuggestionProps } from "./ResearchSuggestion";
export {
  RunStatusCard,
  type CouncilRunProps,
  type CouncilStage,
  type ResearchRunProps,
  type RunStatus,
  type RunStatusCardProps,
} from "./RunStatusCard";
export { RunCard, type RunCardProps } from "./RunCard";
// The Research trail is imported from "./ResearchTrail" itself, by code that loads on demand: through
// this index, its words and styles would join every chunk that shows a run status card.
