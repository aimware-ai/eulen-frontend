import { createContext, type ReactNode, type RefObject, use, useRef } from "react";

/**
 * The composer's field, for what sits outside the conversation and needs to put focus in it: New chat,
 * pressed while a new chat is already open, moves focus to its composer instead of navigating
 * (20-chat.md §5.1).
 */
const ComposerFieldContext = createContext<RefObject<HTMLTextAreaElement | null> | null>(null);

/**
 * The composer's way to send a question it did not type: a follow-up pressed under an answer goes
 * through the composer's own send, so a refusal is said beside the field and the words come back to
 * it (20-chat.md §18.3). Null while no composer is on the page.
 */
const ComposerAskContext = createContext<RefObject<((question: string) => void) | null> | null>(
  null,
);

export function ComposerFieldProvider({ children }: { children: ReactNode }) {
  const field = useRef<HTMLTextAreaElement | null>(null);
  const ask = useRef<((question: string) => void) | null>(null);
  return (
    <ComposerFieldContext value={field}>
      <ComposerAskContext value={ask}>{children}</ComposerAskContext>
    </ComposerFieldContext>
  );
}

export function useComposerField(): RefObject<HTMLTextAreaElement | null> {
  const field = use(ComposerFieldContext);
  if (field === null)
    throw new Error("The composer's field needs a <ComposerFieldProvider> above.");
  return field;
}

export function useComposerAsk(): RefObject<((question: string) => void) | null> {
  const ask = use(ComposerAskContext);
  if (ask === null) throw new Error("The composer's ask needs a <ComposerFieldProvider> above.");
  return ask;
}
