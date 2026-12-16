import type { TRange } from "platejs";
import { type PlateEditor, useEditorRef } from "platejs/react";
import { type KeyboardEvent, useRef, useState } from "react";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { isLinkAddress, removeLink, setLink, toggleList } from "./commands";
import { useT } from "./words";

/** The shortcut each control answers to, by physical key, the same in either language (F15's rule). */
export const SHORTCUTS = {
  bold: "Control+B Meta+B",
  italic: "Control+I Meta+I",
  link: "Control+K Meta+K",
  bulleted: "Control+Shift+8 Meta+Shift+8",
  numbered: "Control+Shift+7 Meta+Shift+7",
  undo: "Control+Z Meta+Z",
  redo: "Control+Shift+Z Meta+Shift+Z",
} as const;

/** The link dialog: opened over the words selected, with their address when they are a link already. */
export function LinkDialog({
  open,
  onOpenChange,
  initial,
  selection,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: string;
  selection: TRange | null;
}) {
  const t = useT();
  const editor = useEditorRef();
  const [address, setAddress] = useState(initial);
  const [error, setError] = useState<string | undefined>(undefined);
  const field = useRef<HTMLInputElement>(null);
  const restore = () => {
    if (selection !== null) editor.tf.select(selection);
  };
  const apply = () => {
    const trimmed = address.trim();
    if (!isLinkAddress(trimmed)) {
      setError(t("writer.link.invalid"));
      return;
    }
    restore();
    setLink(editor, trimmed);
    onOpenChange(false);
    editor.tf.focus();
  };
  const remove = () => {
    restore();
    removeLink(editor);
    onOpenChange(false);
    editor.tf.focus();
  };
  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent size="sm" closeLabel={t("writer.link.cancel")} initialFocus={field}>
        <ModalHeader>
          <ModalTitle>{t("writer.link.title")}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <form
            id="eulen-writer-link-form"
            onSubmit={(event) => {
              event.preventDefault();
              apply();
            }}
          >
            <Input
              label={t("writer.link.address")}
              description={t("writer.link.help")}
              type="url"
              dir="ltr"
              value={address}
              onValueChange={(value) => {
                setAddress(value);
                setError(undefined);
              }}
              {...(error === undefined ? {} : { error })}
              ref={field}
            />
          </form>
        </ModalBody>
        <ModalFooter>
          {initial === "" ? null : (
            <>
              {isLinkAddress(initial) ? (
                <Button
                  variant="ghost"
                  onClick={() => window.open(initial.trim(), "_blank", "noopener,noreferrer")}
                >
                  {t("writer.link.open")}
                </Button>
              ) : null}
              <Button variant="outline" onClick={remove}>
                {t("writer.link.remove")}
              </Button>
            </>
          )}
          <Button variant="primary" type="submit" form="eulen-writer-link-form">
            {t("writer.link.apply")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/**
 * The editor's keyboard shortcuts, by physical key (`KeyboardEvent.code`), so they are the same on an
 * Arabic keyboard. Returns whether the key was handled.
 */
export function handleShortcut(
  event: KeyboardEvent,
  editor: PlateEditor,
  actions: { link: () => void; save: () => void },
): boolean {
  const mod = event.ctrlKey || event.metaKey;
  if (!mod || event.altKey) return false;
  const run = (action: () => void) => {
    event.preventDefault();
    action();
    return true;
  };
  if (!event.shiftKey) {
    if (event.code === "KeyB") return run(() => editor.tf.toggleMark("bold"));
    if (event.code === "KeyI") return run(() => editor.tf.toggleMark("italic"));
    if (event.code === "KeyK") return run(actions.link);
    // The browser's "Save page" would save the app, not the document: the document is saved now.
    if (event.code === "KeyS") return run(actions.save);
    return false;
  }
  if (event.code === "Digit8") return run(() => toggleList(editor, "ul"));
  if (event.code === "Digit7") return run(() => toggleList(editor, "ol"));
  return false;
}
