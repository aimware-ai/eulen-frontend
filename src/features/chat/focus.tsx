import { createContext, type ReactNode, type RefObject, use, useRef } from "react";

/**
 * The composer's field, for what sits outside the conversation and needs to put focus in it: New chat,
 * pressed while a new chat is already open, moves focus to its composer instead of navigating
 * (20-chat.md §5.1).
 */
const ComposerFieldContext = createContext<RefObject<HTMLTextAreaElement | null> | null>(null);

export function ComposerFieldProvider({ children }: { children: ReactNode }) {
  const field = useRef<HTMLTextAreaElement | null>(null);
  return <ComposerFieldContext value={field}>{children}</ComposerFieldContext>;
}

export function useComposerField(): RefObject<HTMLTextAreaElement | null> {
  const field = use(ComposerFieldContext);
  if (field === null)
    throw new Error("The composer's field needs a <ComposerFieldProvider> above.");
  return field;
}
