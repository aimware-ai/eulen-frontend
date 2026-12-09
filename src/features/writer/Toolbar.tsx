import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  Undo2,
} from "lucide-react";
import type { TRange } from "platejs";
import { type PlateEditor, useEditorRef, useEditorSelector } from "platejs/react";
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Button, IconButton } from "../../components/button";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Tooltip } from "../../components/tooltip";
import {
  type BlockStyle,
  currentLink,
  currentList,
  currentStyle,
  inHeading,
  isLinkAddress,
  removeLink,
  setLink,
  setStyle,
  toggleList,
} from "./commands";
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

/**
 * One control of the toolbar. The toolbar is one tab stop whose controls the arrow keys move between
 * (the ARIA toolbar pattern), so the document is one Tab away; a pressed control says so
 * (`aria-pressed`), never by color alone.
 */
function Control({
  label,
  shortcut,
  pressed,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  shortcut?: string;
  pressed?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} side="bottom">
      <IconButton
        label={label}
        variant="ghost"
        size="sm"
        data-toolbar-control=""
        data-pressed={pressed === true ? "" : undefined}
        aria-pressed={pressed}
        aria-keyshortcuts={shortcut}
        disabled={disabled}
        // Keeps the selection in the document: pressing a control never takes focus out of the text.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onPress}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

const STYLES: readonly { style: BlockStyle; icon: ReactNode }[] = [
  { style: "p", icon: <Pilcrow strokeWidth={2} /> },
  { style: "h1", icon: <Heading1 strokeWidth={2} /> },
  { style: "h2", icon: <Heading2 strokeWidth={2} /> },
  { style: "h3", icon: <Heading3 strokeWidth={2} /> },
];

/** Moves focus between the toolbar's controls with the arrow keys, Home and End, skipping disabled ones. */
function rove(event: KeyboardEvent<HTMLDivElement>) {
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      "[data-toolbar-control]:not(:disabled)",
    ),
  );
  const index = controls.findIndex((control) => control === document.activeElement);
  if (index < 0) return;
  // The toolbar runs in the reading direction: the next control is to the left in Arabic.
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  let next: number | null = null;
  if (event.key === "ArrowRight") next = rtl ? index - 1 : index + 1;
  else if (event.key === "ArrowLeft") next = rtl ? index + 1 : index - 1;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = controls.length - 1;
  if (next === null) return;
  event.preventDefault();
  const target = controls[(next + controls.length) % controls.length];
  for (const control of controls) {
    control.tabIndex = control === target ? 0 : -1;
    if (control === target) control.dataset["stop"] = "";
    else delete control.dataset["stop"];
  }
  target?.focus();
}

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

/** What the toolbar shows for the selection, read from the editor as it changes. */
function useSelectionState() {
  return useEditorSelector(
    (editor) => {
      const marks = editor.api.marks() as { bold?: boolean; italic?: boolean } | null;
      return {
        style: currentStyle(editor),
        list: currentList(editor),
        bold: marks?.bold === true,
        italic: marks?.italic === true,
        link: currentLink(editor)?.url ?? null,
        heading: inHeading(editor),
        collapsed: editor.selection === null || editor.api.isCollapsed(),
        canUndo: editor.history.undos.length > 0,
        canRedo: editor.history.redos.length > 0,
      };
    },
    [],
    {
      equalityFn: (a, b) =>
        a.style === b.style &&
        a.list === b.list &&
        a.bold === b.bold &&
        a.italic === b.italic &&
        a.link === b.link &&
        a.heading === b.heading &&
        a.collapsed === b.collapsed &&
        a.canUndo === b.canUndo &&
        a.canRedo === b.canRedo,
    },
  );
}

/**
 * The formatting toolbar (32-writer.md §5.2): the text style, bold and italic, the two lists, a link,
 * and undo and redo, each also on its keyboard shortcut. Disabled, not hidden, where a control cannot
 * apply (a link or bold in a heading, which the backend stores as plain text).
 */
export function Toolbar({
  disabled,
  onLink,
}: {
  disabled: boolean;
  /** Opens the link dialog over the current selection. */
  onLink: () => void;
}) {
  const t = useT();
  const editor = useEditorRef();
  const state = useSelectionState();
  const toolbar = useRef<HTMLDivElement>(null);
  // After every render: exactly one enabled control is the toolbar's tab stop (a control that became
  // disabled, such as Undo with nothing to undo, hands it to the first enabled one).
  useLayoutEffect(() => {
    const root = toolbar.current;
    if (root === null) return;
    const controls = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-toolbar-control]"));
    const enabled = controls.filter((control) => !control.disabled);
    const stop =
      enabled.find((control) => control.tabIndex === 0 && control.dataset["stop"] === "") ??
      enabled[0];
    for (const control of controls) {
      control.tabIndex = control === stop ? 0 : -1;
      if (control === stop) control.dataset["stop"] = "";
      else delete control.dataset["stop"];
    }
  });
  const styleLabel = (style: BlockStyle) => t(`writer.style.${style}`);
  return (
    <div
      role="toolbar"
      tabIndex={-1}
      aria-label={t("writer.toolbar.label")}
      aria-disabled={disabled || undefined}
      className="eulen-writer-toolbar"
      onKeyDown={rove}
      ref={toolbar}
    >
      <div className="eulen-writer-toolbar-group">
        {STYLES.map(({ style, icon }) => (
          <Control
            key={style}
            label={styleLabel(style)}
            pressed={state.style === style}
            disabled={disabled}
            onPress={() => setStyle(editor, style)}
          >
            {icon}
          </Control>
        ))}
      </div>
      <div className="eulen-writer-toolbar-group">
        <Control
          label={t("writer.format.bold")}
          shortcut={SHORTCUTS.bold}
          pressed={state.bold}
          disabled={disabled || state.heading}
          onPress={() => {
            editor.tf.toggleMark("bold");
            editor.tf.focus();
          }}
        >
          <Bold strokeWidth={2} />
        </Control>
        <Control
          label={t("writer.format.italic")}
          shortcut={SHORTCUTS.italic}
          pressed={state.italic}
          disabled={disabled || state.heading}
          onPress={() => {
            editor.tf.toggleMark("italic");
            editor.tf.focus();
          }}
        >
          <Italic strokeWidth={2} />
        </Control>
        <Control
          label={t("writer.format.link")}
          shortcut={SHORTCUTS.link}
          pressed={state.link !== null}
          disabled={disabled || state.heading || (state.collapsed && state.link === null)}
          onPress={onLink}
        >
          <Link2 strokeWidth={2} />
        </Control>
      </div>
      <div className="eulen-writer-toolbar-group">
        <Control
          label={t("writer.format.bulleted")}
          shortcut={SHORTCUTS.bulleted}
          pressed={state.list === "ul"}
          disabled={disabled}
          onPress={() => toggleList(editor, "ul")}
        >
          <List strokeWidth={2} className="eulen-writer-mirror" />
        </Control>
        <Control
          label={t("writer.format.numbered")}
          shortcut={SHORTCUTS.numbered}
          pressed={state.list === "ol"}
          disabled={disabled}
          onPress={() => toggleList(editor, "ol")}
        >
          <ListOrdered strokeWidth={2} className="eulen-writer-mirror" />
        </Control>
      </div>
      <div className="eulen-writer-toolbar-group">
        <Control
          label={t("writer.format.undo")}
          shortcut={SHORTCUTS.undo}
          disabled={disabled || !state.canUndo}
          onPress={() => {
            editor.tf.undo();
            editor.tf.focus();
          }}
        >
          <Undo2 strokeWidth={2} className="eulen-writer-mirror" />
        </Control>
        <Control
          label={t("writer.format.redo")}
          shortcut={SHORTCUTS.redo}
          disabled={disabled || !state.canRedo}
          onPress={() => {
            editor.tf.redo();
            editor.tf.focus();
          }}
        >
          <Redo2 strokeWidth={2} className="eulen-writer-mirror" />
        </Control>
      </div>
    </div>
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
