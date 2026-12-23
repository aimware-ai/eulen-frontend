import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useIntl } from "react-intl";
import { useComposerField } from "../chat/focus";
import { type Draft, NEW_DRAFT, useDraftActions } from "../drafts";
import type { FileKind } from "./file";

/**
 * Asking about a passage the student selected (34-reader-architecture.md §10, R9): the passage goes into
 * the composer's draft as a quotation headed by where it came from, and the turn is narrowed to the file
 * (`ScopeRequest`, `library_item` or `attachment`), replacing any narrowing the draft had. From the
 * reader's own address it goes to a new chat; beside a conversation, to that conversation's composer, so
 * the student keeps their place. Nothing is sent: the student writes the question,
 * or changes the one they started from.
 */

/** What a selection starts from: the words after it, and a way of working chosen for the message. */
export interface PassageQuestion {
  text: string;
  skills?: Draft["skills"];
}

/** The draft's words with a quotation added after them, a blank line apart. */
export function withQuotation(text: string, heading: string, passage: string): string {
  const quoted = passage
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
  const block = `${heading}\n${quoted}\n\n`;
  const before = text.trimEnd();
  return before === "" ? block : `${before}\n\n${block}`;
}

export function useAskAboutPassage() {
  const intl = useIntl();
  const drafts = useDraftActions();
  const navigate = useNavigate();
  const field = useComposerField();
  return useCallback(
    (
      file: { kind: FileKind; id: string; title: string },
      passage: { text: string; page: number },
      threadId: string | null,
      question: PassageQuestion = { text: "" },
    ) => {
      const heading = intl.formatMessage(
        { id: "reader.selection.quote" },
        // The page is a locator in the student's own text: it keeps its digits (FRONTEND_TECH_STACK.md §5.4).
        { title: file.title, page: String(passage.page) },
      );
      drafts.update(threadId ?? NEW_DRAFT, (draft) => ({
        ...draft,
        text: withQuotation(draft.text, heading, passage.text) + question.text,
        skills: { ...draft.skills, ...question.skills },
        scope: {
          kind: file.kind === "library" ? "library_item" : "attachment",
          items: [{ id: file.id, label: file.title }],
        },
      }));
      if (threadId === null) {
        void navigate({ to: "/" });
        return;
      }
      requestAnimationFrame(() => field.current?.focus());
    },
    [intl, drafts, navigate, field],
  );
}
