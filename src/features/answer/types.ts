import type { Citation, CitationMarker, InlineDiagram } from "../conversation";

export interface AnswerProps {
  /** The answer's Markdown, whole or as much as has arrived. */
  content: string;
  /** The answer is still arriving: unfinished Markdown is completed for display as it comes. */
  streaming?: boolean;
  /** The verified sources beneath the answer (`MessageResponse.citations`). */
  citations?: readonly Citation[];
  /** Where each citation marker sits in `content` (`MessageResponse.citation_markers`). */
  citationMarkers?: readonly CitationMarker[];
  /** The backend's judgment of each diagram block (`MessageResponse.diagrams`, or a turn's `diagrams`). */
  diagrams?: readonly InlineDiagram[];
}
