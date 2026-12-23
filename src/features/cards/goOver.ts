import { useNavigate } from "@tanstack/react-router";
import { NEW_DRAFT, useDraftActions } from "../drafts";
import type { Miss } from "./session";
import { type T, useT } from "./words";

/**
 * Going over a session's misses in Chat (29-flashcards.md §4.5): the questions missed, what the student
 * answered and the right answers go into the new chat's draft, about the set's course where it has one.
 * Nothing is sent: they read it, change it and press Send.
 */

/** The most misses one message carries: more is a new study session, not a conversation. */
export const MISSES_IN_CHAT = 10;
/** The most of one card's text it carries: enough for any question, short enough to read back. */
const TEXT_IN_CHAT = 600;

function shortened(text: string): string {
  const whole = text.trim();
  if (whole.length <= TEXT_IN_CHAT) return whole;
  // A character stored in two halves is never cut between them.
  const cut = whole.slice(0, TEXT_IN_CHAT).replace(/[\uD800-\uDBFF]$/, "");
  return `${cut.trimEnd()}…`;
}

/** The message, in the interface's language: what is asked, then each miss. */
export function missesMessage(t: T, title: string, misses: readonly Miss[]): string {
  const carried = misses.slice(0, MISSES_IN_CHAT);
  const opening =
    carried.length < misses.length
      ? t("cards.goOver.some", {
          title,
          count: carried.length,
          total: misses.length,
        })
      : t("cards.goOver.all", { title });
  const parts = carried.map(({ card, answer }, index) =>
    [
      t("cards.goOver.question", { n: index + 1, text: shortened(card.prompt) }),
      ...(answer === null || answer.trim() === ""
        ? []
        : [t("cards.goOver.mine", { text: shortened(answer) })]),
      t("cards.goOver.right", { text: shortened(card.answer) }),
    ].join("\n"),
  );
  return [opening, ...parts].join("\n\n");
}

/** Puts the misses into the new chat's draft, after any words already there, and opens it. */
export function useGoOver(): (
  title: string,
  misses: readonly Miss[],
  course: string | null,
) => void {
  const t = useT();
  const drafts = useDraftActions();
  const navigate = useNavigate();
  return (title, misses, course) => {
    const message = missesMessage(t, title, misses);
    drafts.update(NEW_DRAFT, (draft) => {
      const before = draft.text.trimEnd();
      // Pressed again on the way back: the misses are there already, once.
      if (before.includes(message)) return draft;
      return { ...draft, text: before === "" ? message : `${before}\n\n${message}` };
    });
    // The new chat takes the course from its address and chooses it for the message (46-courses.md §4.4).
    void navigate({ to: "/", search: course === null ? {} : { course } });
  };
}
