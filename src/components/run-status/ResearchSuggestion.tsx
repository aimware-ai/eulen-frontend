import { Telescope } from "lucide-react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { Button } from "../button";
import "./research-suggestion.css";

export interface ResearchSuggestionProps {
  /** Opens Deep research's confirmation, which names the cost (`DeepResearchControl`). */
  onAccept: () => void;
  /** Removes the suggestion. The answer is not affected: it continues regardless. */
  onDismiss: () => void;
}

/**
 * Deep research suggested for the question just asked (components/RunStatus.md §Suggestion, blueprint
 * §6.3, 20-chat.md §5.4): when the turn's stream reports `deep_research_suggested`, a quiet line under
 * the answer with "Go deeper" and "Not now". The backend never sends it on a plan without deep research.
 * It is read politely when it appears and makes no sound: the answer's own finish is the moment's cue.
 */
export function ResearchSuggestion({ onAccept, onDismiss }: ResearchSuggestionProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  return (
    <div className="eulen-research-suggestion" data-reduced-motion={reduced ? "" : undefined}>
      <Telescope className="eulen-research-suggestion-icon" strokeWidth={2} aria-hidden="true" />
      <output className="eulen-research-suggestion-text" dir="auto">
        {intl.formatMessage({ id: "researchSuggestion.text" })}
      </output>
      <div className="eulen-research-suggestion-actions">
        <Button variant="outline" size="sm" onClick={onAccept}>
          {intl.formatMessage({ id: "researchSuggestion.accept" })}
        </Button>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          {intl.formatMessage({ id: "researchSuggestion.dismiss" })}
        </Button>
      </div>
    </div>
  );
}
