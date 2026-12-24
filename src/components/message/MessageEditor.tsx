import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../button";
import { type SendMode, SendModeMenu } from "../composer/SendModeMenu";
import { Textarea } from "../textarea";
import { isComposing } from "../../lib/composing";

export interface MessageEditorProps {
  /** The words being edited, as they were sent or queued. */
  value: string;
  /** The field's name: "Edit your message", "Reword your waiting message". */
  label: string;
  /** The primary action's words: "Send" for an edit, which answers again; "Save" for a rewording. */
  submitLabel: string;
  /** Called with the new words, trimmed, when they changed and are not empty; and the send mode. */
  onSubmit: (content: string, mode: SendMode) => void;
  /** Escape, Cancel, or Send with nothing changed. */
  onCancel: () => void;
  /** An answer of the thread is running: an edit offers After this answer or Now, as the Composer. */
  running?: boolean | undefined;
}

/**
 * A message's words made editable in place (components/Message.md): a field that grows with its
 * text, with Cancel and the one primary action. Enter submits (never mid-composition), Shift+Enter
 * adds a line, Escape cancels. Focus starts in the field, at its end; the caller returns it to what
 * started the edit.
 */
export function MessageEditor({
  value,
  label,
  submitLabel,
  onSubmit,
  onCancel,
  running = false,
}: MessageEditorProps) {
  const intl = useIntl();
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(value);
  const [mode, setMode] = useState<SendMode>("queue");

  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);

  const submit = () => {
    const content = draft.trim();
    if (content === "" || content === value.trim()) {
      onCancel();
      return;
    }
    onSubmit(content, mode);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    if (isComposing(event)) return;
    event.preventDefault();
    submit();
  };

  return (
    <div className="eulen-message-editor">
      <Textarea
        ref={field}
        aria-label={label}
        value={draft}
        onValueChange={setDraft}
        autoResize
        rows={1}
        maxRows={10}
        dir="auto"
        onKeyDown={onKeyDown}
      />
      <div className="eulen-message-editor-bar">
        {running ? <SendModeMenu mode={mode} onModeChange={setMode} /> : null}
        <span className="eulen-message-editor-spacer" />
        <Button variant="outline" size="sm" onClick={onCancel}>
          {intl.formatMessage({ id: "message.editor.cancel" })}
        </Button>
        <Button variant="primary" size="sm" disabled={draft.trim() === ""} onClick={submit}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
