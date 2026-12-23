import { useMe } from "../preferences/usePreferences";
import type { ThreadDetail } from "../conversation";
import { TEACH_BACK } from "../drafts";

/**
 * Whether what was missed in a conversation can be gone over (29-flashcards.md §4.10): a student, in a
 * conversation of their own that no group reads, once they have written in it.
 */
export function useMissedOffer(detail: ThreadDetail | undefined): {
  /** The conversation's newest message, or null where this is not offered. */
  newest: string | null;
  /** Whether it is worth offering beneath the answer too: they are studying here, not only asking. */
  suggested: boolean;
} {
  const me = useMe().data;
  const newest = detail?.messages.at(-1)?.id ?? null;
  if (
    detail === undefined ||
    me === undefined ||
    me.role !== "student" ||
    detail.thread.study_group_id !== null ||
    detail.thread.creator_user_id !== me.id
  ) {
    return { newest: null, suggested: false };
  }
  const mine = detail.messages.filter((message) => message.role === "user");
  const explaining = mine.some((message) => message.skills.includes(TEACH_BACK.study_method));
  return {
    newest: mine.length === 0 ? null : newest,
    // One question is not a session: there is an answer of theirs to check from the second message on.
    suggested: mine.length >= 2 && (explaining || detail.thread.course_id !== null),
  };
}
