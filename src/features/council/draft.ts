import { useCallback, useEffect, useState } from "react";
import { z } from "../../lib/api/zod";

/**
 * The question being written to Council, kept for this tab (30-council-and-tasks.md §5.1): it survives
 * opening a past session and coming back, and "Ask again" puts a question here. Session storage holds it
 * for the tab's life and no longer, as the chat's drafts are held per tab; it is never sent anywhere.
 */

const KEY = "eulen.council.draft";

const draftSchema = z.object({
  text: z.string(),
  /** The skill chosen in each category, by category id; null for none. */
  skills: z.record(z.string(), z.string().nullable()),
});
export type CouncilDraft = z.output<typeof draftSchema>;

const EMPTY: CouncilDraft = { text: "", skills: {} };

function read(): CouncilDraft {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw === null) return EMPTY;
    const parsed = draftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY;
  } catch {
    // Storage refused (a private window's quota) or a value that is not JSON: start empty.
    return EMPTY;
  }
}

function write(draft: CouncilDraft): void {
  try {
    if (draft.text === "" && Object.values(draft.skills).every((skill) => skill === null)) {
      sessionStorage.removeItem(KEY);
    } else {
      sessionStorage.setItem(KEY, JSON.stringify(draft));
    }
  } catch {
    // Storage refused: the draft lives on in the page's state until the page goes.
  }
}

/** Puts a question in the draft, replacing what was there: "Ask again". */
export function seedDraft(text: string): void {
  write({ ...read(), text });
}

/** Forgets the draft: the backend accepted it. */
export function clearDraft(): void {
  write(EMPTY);
}

/** The draft, read once when the page opens and written as it changes. */
export function useCouncilDraft(): [
  CouncilDraft,
  (update: (current: CouncilDraft) => CouncilDraft) => void,
] {
  const [draft, setDraft] = useState<CouncilDraft>(read);
  useEffect(() => write(draft), [draft]);
  const update = useCallback(
    (change: (current: CouncilDraft) => CouncilDraft) => setDraft(change),
    [],
  );
  return [draft, update];
}
