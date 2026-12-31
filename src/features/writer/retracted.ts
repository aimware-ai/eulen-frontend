import { createContext, use } from "react";

/**
 * The sources the open document cites that the backend knows to be retracted papers
 * (`DocumentResponse.retracted_sources`), by the id the content cites each by: a passage's `chunk_id`, or
 * a reference's own id. Empty where nothing is known, which says nothing about a source.
 */
export const RetractedSourcesContext = createContext<ReadonlySet<string>>(new Set());

export function useRetractedSources(): ReadonlySet<string> {
  return use(RetractedSourcesContext);
}
