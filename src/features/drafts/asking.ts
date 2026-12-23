import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useDraftActions } from "./DraftsProvider";
import { type Draft, type DraftScope, NEW_DRAFT } from "./store";

/** Words put after what the draft already says, a blank line apart: nothing the student wrote is lost. */
export function withWords(text: string, words: string): string {
  const before = text.trimEnd();
  return before === "" ? words : `${before}\n\n${words}`;
}

/**
 * Starts a question from elsewhere in the app (a card, a course's topic): its words go into the new
 * chat's draft and the message is narrowed to `scope`, then the new chat opens. Nothing is sent
 * (20-chat.md): the student reads it, changes it and sends it. Without a scope the draft keeps its own; `skills`
 * are chosen for it.
 */
export function useStartAsking(): (
  words: string,
  scope: DraftScope | null,
  skills?: Draft["skills"],
) => void {
  const drafts = useDraftActions();
  const navigate = useNavigate();
  return useCallback(
    (words, scope, skills = {}) => {
      drafts.update(NEW_DRAFT, (draft) => ({
        ...draft,
        text: withWords(draft.text, words),
        ...(scope === null ? {} : { scope }),
        skills: { ...draft.skills, ...skills },
      }));
      void navigate({ to: "/" });
    },
    [drafts, navigate],
  );
}
