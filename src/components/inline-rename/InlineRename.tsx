import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Input } from "../input";
import "./inline-rename.css";
import { isComposing } from "../../lib/composing";

/**
 * How a rename ended: by a key (Enter or Escape), when the caller returns focus to what started it, or
 * by focus leaving the field, when it went where the student sent it and stays there.
 */
export type InlineRenameEnd = "key" | "blur";

export interface InlineRenameProps {
  /** The current name; empty when it has none yet ("Untitled"). */
  value: string;
  /** The field's accessible name: "Conversation title". */
  label: string;
  /**
   * Saves a changed, non-empty name, trimmed. The caller saves it optimistically and, if the server
   * refuses, puts the old name back and says why (08-interaction.md §6).
   */
  onSave: (name: string, end: InlineRenameEnd) => void;
  /** Ends editing without a change: Escape, or leaving the field unchanged or empty. */
  onCancel: (end: InlineRenameEnd) => void;
  /** The most characters a name may have: eulen-backend's `ThreadTitle` allows 80. */
  maxLength?: number | undefined;
  /** `sm` in a list row, `md` in a header. Default `sm`. */
  size?: "sm" | "md" | undefined;
  className?: string | undefined;
}

/**
 * Renames something where its name is shown (components/InlineRename.md): the name becomes a field
 * holding it, selected, with focus in it. Enter saves; leaving the field saves a change; Escape puts the
 * old name back. An empty name is refused in place on Enter and quietly dropped on leaving. Nothing
 * else on the page changes. After a key the caller returns focus to what started the rename; after
 * focus left, it stays where the student moved it.
 */
export function InlineRename({
  value,
  label,
  onSave,
  onCancel,
  maxLength = 80,
  size = "sm",
  className,
}: InlineRenameProps) {
  const intl = useIntl();
  const field = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | undefined>(undefined);
  // Enter or Escape ends editing; the blur that follows must not end it a second time.
  const ended = useRef(false);

  useLayoutEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  const finish = (save: boolean, end: InlineRenameEnd) => {
    if (ended.current) return;
    const name = draft.trim();
    if (save && name !== "" && name !== value.trim()) {
      ended.current = true;
      onSave(name, end);
      return;
    }
    ended.current = true;
    onCancel(end);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finish(false, "key");
      return;
    }
    if (event.key !== "Enter" || isComposing(event)) return;
    event.preventDefault();
    if (draft.trim() === "") {
      setError(intl.formatMessage({ id: "inlineRename.empty" }));
      return;
    }
    finish(true, "key");
  };

  return (
    <div className={["eulen-inline-rename", className].filter(Boolean).join(" ")}>
      <Input
        ref={field}
        aria-label={label}
        size={size}
        value={draft}
        maxLength={maxLength}
        showCount={false}
        {...(error === undefined ? {} : { error })}
        autoComplete="off"
        dir="auto"
        onValueChange={(next) => {
          setDraft(next);
          if (error !== undefined && next.trim() !== "") setError(undefined);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => finish(true, "blur")}
      />
    </div>
  );
}
